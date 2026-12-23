"""
documents.py — the paper an order produces.

**This service never issues an invoice.** It issues a *proforma* (predračun),
which is a request for payment and not a tax document. The invoice (račun) is
the accounting system's job: one numbering sequence, one place that reports
VAT, one place that knows about fiscal verification. A shop that printed its
own invoice numbers would be a second sequence nobody reconciles, and the
first VAT return would find it. The ERP already has `invoices` and `minimax`
endpoints; the order reaches it through the outbox, and the invoice comes back
from there.

So what is here: a proforma, and the confirmation the customer gets when the
order is recorded. Both in English and Chinese, because the shop sells in both.

Output is HTML, not PDF. A PDF with Slovenian and Chinese text needs embedded
fonts and a library, and this service has no dependencies by design; the page
prints to PDF from any browser, and the document that an accountant files is
the ERP's invoice anyway.

The exemption clauses below are the ones for GOODS, which is what we ship:

  * intra-EU supply to a VAT-registered business → Article 138(1) of Directive
    2006/112/EC, 1. točka 46. člena ZDDV-1. NOT Article 196, which is the
    reverse charge for services and is what gets written by mistake.
  * export outside the EU → Article 146 of Directive 2006/112/EC,
    1. točka 52. člena ZDDV-1.
"""

from __future__ import annotations

import html
import json
import logging
import os
import re
from datetime import datetime, timedelta, timezone

log = logging.getLogger("shop.documents")

# --------------------------------------------------------------------------
# Who is selling. Overridable, but the defaults are the company's real
# registration details as published on emotres.com.
# --------------------------------------------------------------------------

SELLER = {
    "name": os.environ.get("SELLER_NAME", "MOTRES d.o.o."),
    "street": os.environ.get("SELLER_STREET", "Kotnikova ulica 34"),
    "city": os.environ.get("SELLER_CITY", "1000 Ljubljana"),
    "country": os.environ.get("SELLER_COUNTRY", "Slovenia"),
    "reg": os.environ.get("SELLER_REG_NO", "7255691000"),
    "vat": os.environ.get("SELLER_VAT_ID", "SI22399933"),
    "email": os.environ.get("SELLER_EMAIL", "sales@emotres.com"),
    "web": os.environ.get("SELLER_WEB", "emotres.com"),
    # Register extract of 10 July 2026. The court is printed only once somebody
    # has confirmed its name.
    "capital_cents": int(os.environ.get("SELLER_CAPITAL_CENTS", "1300000")),
    "court": os.environ.get("SELLER_COURT", "").strip(),
}

# Bank details are NOT hard-coded. A proforma carrying the wrong IBAN sends a
# customer's money to a stranger, so an unset IBAN prints "we will send the
# payment details" instead of a number somebody guessed.
BANK = {
    "holder": os.environ.get("BANK_HOLDER", SELLER["name"]),
    "name": os.environ.get("BANK_NAME", "").strip(),
    "iban": os.environ.get("BANK_IBAN", "").strip(),
    "bic": os.environ.get("BANK_BIC", "").strip(),
}

PROFORMA_VALID_DAYS = int(os.environ.get("PROFORMA_VALID_DAYS", "14"))

# Country names, generated from the same list the checkout offers
# (scripts/export-catalogue.ts). A document prints "Germany", not "DE"; and
# because the list is generated, a country cannot be selectable on the form
# and unknown on the paperwork.
COUNTRIES_PATH = os.environ.get(
    "SHOP_COUNTRIES_PATH", os.path.join(os.path.dirname(os.path.abspath(__file__)), "countries.json")
)


# Eurosender's service codes, with the names it gives them itself.
SERVICE_NAMES = {
    "selection": ("Standard", "标准快递", "Standardna dostava"),
    "flexi": ("Standard Flexi", "标准快递（灵活）", "Standardna dostava Flexi"),
    "regular_plus": ("Priority", "优先快递", "Prednostna dostava"),
    "express": ("Priority Express", "特快专递", "Prednostna ekspresna dostava"),
}


def _load_countries() -> dict:
    try:
        with open(COUNTRIES_PATH, encoding="utf-8") as fh:
            return json.load(fh).get("countries", {})
    except (OSError, ValueError) as exc:
        log.warning("country names unavailable (%s) — documents will show codes", exc)
        return {}


COUNTRIES = _load_countries()


def country_name(code: str, lang: str) -> str:
    """The country's name, or its code when we have no name for it."""
    entry = COUNTRIES.get((code or "").upper())
    return (entry or {}).get(lang) or (entry or {}).get("en") or (code or "")
SITE_URL = os.environ.get("SITE_URL", "https://emotres.com").rstrip("/")


def bank_configured() -> bool:
    return bool(BANK["iban"])


# --------------------------------------------------------------------------
# Wording
# --------------------------------------------------------------------------

T = {
    "en": {
        "proforma": "Proforma invoice",
        "not_invoice": (
            "This is a proforma invoice — a request for payment, not a tax invoice. "
            "The invoice follows once payment is received."
        ),
        "issued": "Issued",
        "valid_until": "Valid until",
        "reference": "Order reference",
        "seller": "Seller",
        "buyer": "Buyer",
        "reg_no": "Reg. No.",
        "vat_id": "VAT ID",
        # Art. 138.a(4): the receipt repeats what was submitted and when.
        "wd_subject": "Withdrawal received — order",
        "wd_title": "Withdrawal from the contract — confirmation of receipt",
        "wd_greeting": "We have received your withdrawal.",
        "wd_body": (
            "This confirms that we received your notice of withdrawal from the "
            "contract. Below is what you submitted, and the date and time we "
            "received it. Nothing further is required from you to withdraw."
        ),
        "wd_business": (
            "This confirms that we received your request to cancel the order. "
            "Your order was placed as a business; the right to withdraw without "
            "a reason applies to consumers. The request alone does not end the "
            "contract: we will reply in writing whether we can cancel it."
        ),
        "wd_business_subject": "Request to cancel received — order",
        "wd_business_greeting": "We have received your request to cancel.",
        "wd_submitted": "Received on",
        # The consumer's own declaration. Art. 138.a(4) makes us repeat it back
        # to them, so it has to be in a language they can read.
        "wd_decl": (
            "I hereby give notice that I withdraw from my contract of sale of "
            "the following goods: {items}. Order {ref}, ordered on {date}. "
            "Consumer: {name}."
        ),
        "wd_decl_note": " Note from the customer: {note}",
        "wd_statement": "What you submitted",
        "wd_next": "What happens next",
        "wd_next_body": (
            "If the motor has not shipped, we stop it and refund you. If it has, "
            "send it back within 14 days of this notice; you pay the return "
            "carriage. We refund within 14 days of this notice, by the way you "
            "paid, and we may wait until the motor is back or you show us it was "
            "sent. Delivery is refunded at our standard rate."
        ),
        "description": "Description",
        "qty": "Qty",
        "unit_net": "Unit price, net",
        "line_net": "Net",
        "delivery": "Delivery",
        "goods_net": "Goods, net",
        "vat": "VAT",
        "total": "Total payable",
        "payment": "Payment",
        "pay_by_transfer": (
            "Pay by bank transfer to the account below, quoting the order reference "
            "as the payment reference."
        ),
        "pay_pending": (
            "Payment details will be sent to you by e-mail. Nothing is charged "
            "automatically."
        ),
        "holder": "Account holder",
        "bank": "Bank",
        "iban": "IBAN",
        "bic": "BIC/SWIFT",
        "payment_ref": "Payment reference",
        "lead_time": "Lead time",
        "questions": "Questions about this order",
        "exempt_eu": (
            "Exempt from VAT — intra-Community supply of goods, Article 138(1) of "
            "Council Directive 2006/112/EC (1. točka 46. člena ZDDV-1). VAT is "
            "accounted for by the recipient."
        ),
        "exempt_export": (
            "Exempt from VAT — export of goods, Article 146 of Council Directive "
            "2006/112/EC (1. točka 52. člena ZDDV-1). Import duty and local taxes "
            "in the destination country are payable by the buyer."
        ),
        "confirm_subject": "Your eMotres order {ref}",
        "confirm_greeting": "Thank you. We confirm your order.",
        "confirm_body": (
            "Nothing has been charged. Please pay within {days} days of this e-mail; "
            "the bank details are in the proforma invoice."
        ),
        "terms_note": "Our Terms & Conditions, version {version}, apply to your order. A copy follows; please keep this e-mail.",
        "reg_company": "Company registration No.",
        "req_subject": "We have received your order request {ref}",
        "req_greeting": "Thank you. We have received your order request.",
        "req_body": (
            "Our sales team checks it and answers by e-mail, usually within two working "
            "days. Please do not pay yet: you get the proforma invoice with our "
            "confirmation, and the contract is concluded only then."
        ),
        "dec_subject": "Your order request {ref}",
        "dec_greeting": "We are sorry, we cannot accept this order.",
        "dec_body": "No contract has been concluded and nothing is due. Reply to this e-mail if you have a question.",
        "dec_reason": "Reason",
        "lap_subject": "Your order request {ref} has lapsed",
        "lap_greeting": "We are sorry, we did not confirm your order in time.",
        "lap_body": "The order has lapsed and nothing is due. If you still want the motors, reply to this e-mail or order again.",
        "back_subject": "You have taken back your order request",
        "back_greeting": "You have taken back your order request.",
        "back_body": "We had not confirmed it yet, so no contract has been concluded and nothing is due.",
        "back_check": (
            "We have not confirmed this order yet, so you can still take it back. This message "
            "came without your order link, so we first check that it is from you. If it is, "
            "confirm it by e-mail to sales@emotres.com; the time below counts. If it is not, "
            "please tell us there too: until then we leave the order open."
        ),
        "confirm_view": "View your order",
        "confirm_proforma": "Proforma invoice",
        "capital": "Share capital",
        "country": "Slovenia",
        "confirm_card": "Pay by card or by bank transfer",
        "paid_on": "Paid by card on {date}. Nothing more is due.",
        "paid_subject": "Payment received for your eMotres order {ref}",
        "paid_body": "We have received your payment. The tax invoice follows by e-mail.",
        "paid_amount": "Amount paid",
        "commercial_subject": "Invoice {number} for your eMotres order {ref}",
        "commercial_body": "Our invoice {number} is attached.",
        "credit_note_subject": "Credit note {number} for your eMotres order {ref}",
        "credit_note_body": "Our credit note {number} is attached.",
        "advance_subject": "Advance payment invoice {number} for your eMotres order {ref}",
        "advance_body": "Our advance payment invoice {number} is attached. It confirms the payment we received; there is nothing more to pay on it.",
        "advance_credit_subject": "Credit note {number} to the advance payment invoice, eMotres order {ref}",
        "advance_credit_body": "Our credit note {number} to the advance payment invoice is attached.",
        "proforma_subject": "New proforma invoice {number} for your eMotres order {ref}",
        "proforma_body": "The attached proforma invoice {number} replaces the one we sent before. If you have not paid yet, please use only this one.",
        "shipped_subject": "Your eMotres order {ref} is on its way",
        "shipped_body": "Your parcel has been handed over to the courier.",
        "shipped_carrier": "Courier",
        "shipped_tracking": "Tracking number",
        "shipped_track": "Track the parcel",
    },
    "sl": {
        "proforma": "Predračun",
        "not_invoice": (
            "To je predračun, torej poziv k plačilu, in ni račun. "
            "Račun izdamo po prejemu plačila."
        ),
        "issued": "Datum izdaje",
        "valid_until": "Velja do",
        "reference": "Številka naročila",
        "seller": "Prodajalec",
        "buyer": "Kupec",
        "reg_no": "Matična številka",
        "vat_id": "ID za DDV",
        "wd_subject": "Prejeli smo odstop od pogodbe — naročilo",
        "wd_title": "Odstop od pogodbe — potrdilo o prejemu",
        "wd_greeting": "Prejeli smo vaše obvestilo o odstopu od pogodbe.",
        "wd_body": (
            "Potrjujemo prejem vašega obvestila o odstopu od pogodbe. V nadaljevanju "
            "navajamo njegovo vsebino ter datum in čas prejema. Za odstop vam ni treba "
            "storiti ničesar več."
        ),
        "wd_business": (
            "Potrjujemo prejem vaše prošnje za preklic naročila. Naročilo ste oddali kot "
            "podjetje, pravica do odstopa brez navedbe razloga pa velja za potrošnike. "
            "Prošnja sama ne pomeni prenehanja pogodbe: pisno vam bomo odgovorili, ali "
            "lahko naročilo prekličemo."
        ),
        "wd_business_subject": "Prejeli smo prošnjo za preklic — naročilo",
        "wd_business_greeting": "Prejeli smo vašo prošnjo za preklic.",
        "wd_submitted": "Prejeto",
        "wd_decl": (
            "Obveščam vas, da odstopam od pogodbe za prodajo naslednjega blaga: {items}. "
            "Naročilo {ref}, oddano dne {date}. Potrošnik: {name}."
        ),
        "wd_decl_note": " Opomba kupca: {note}",
        "wd_statement": "Vsebina vašega obvestila",
        "wd_next": "Kako naprej",
        "wd_next_body": (
            "Če motorja še nismo odposlali, ga ne bomo poslali in vam vrnemo plačilo. Če je "
            "že odposlan, ga vrnite v 14 dneh od tega obvestila; stroške vračila krijete "
            "sami. Plačilo vrnemo v 14 dneh od prejema tega obvestila z enakim plačilnim "
            "sredstvom, kot ste ga uporabili, pri čemer lahko počakamo, da motor prejmemo "
            "ali da nam predložite dokazilo, da ste ga poslali. Stroške dostave vrnemo v "
            "višini naše najcenejše standardne dostave."
        ),
        "description": "Opis",
        "qty": "Količina",
        "unit_net": "Cena na enoto brez DDV",
        "line_net": "Znesek brez DDV",
        "delivery": "Dostava",
        "goods_net": "Blago brez DDV",
        "vat": "DDV",
        "total": "Skupaj za plačilo",
        "payment": "Plačilo",
        "pay_by_transfer": (
            "Plačajte z bančnim nakazilom na spodnji račun in kot sklic navedite številko "
            "naročila."
        ),
        "pay_pending": (
            "Podatke za plačilo vam pošljemo po e-pošti. Samodejno vam ne zaračunamo ničesar."
        ),
        "holder": "Imetnik računa",
        "bank": "Banka",
        "iban": "IBAN",
        "bic": "BIC/SWIFT",
        "payment_ref": "Sklic",
        "lead_time": "Dobavni rok",
        "questions": "Vprašanja o tem naročilu",
        "exempt_eu": (
            "Oproščeno plačila DDV — dobava blaga znotraj Unije, 1. točka 46. člena ZDDV-1 "
            "(člen 138(1) Direktive Sveta 2006/112/ES). DDV obračuna prejemnik."
        ),
        "exempt_export": (
            "Oproščeno plačila DDV — izvoz blaga, 1. točka 52. člena ZDDV-1 (člen 146 "
            "Direktive Sveta 2006/112/ES). Uvozne dajatve in davke v namembni državi plača "
            "kupec."
        ),
        "confirm_subject": "Vaše naročilo eMotres {ref}",
        "confirm_greeting": "Hvala. Vaše naročilo potrjujemo.",
        "confirm_body": (
            "Zaračunali vam nismo še ničesar. Prosimo, plačajte v {days} dneh po prejemu "
            "tega sporočila; podatki za nakazilo so na predračunu."
        ),
        "terms_note": "Za vaše naročilo veljajo naši splošni pogoji, različica {version}. Izvod je spodaj; to sporočilo shranite.",
        "reg_company": "Matična številka podjetja",
        "req_subject": "Prejeli smo vaše povpraševanje za naročilo {ref}",
        "req_greeting": "Hvala. Prejeli smo vaše povpraševanje za naročilo.",
        "req_body": (
            "Naša prodaja ga pregleda in vam odgovori po e-pošti, običajno v dveh delovnih "
            "dneh. Prosimo, da še ne plačate: predračun prejmete skupaj z našo potrditvijo in "
            "šele takrat je pogodba sklenjena."
        ),
        "dec_subject": "Vaše povpraševanje za naročilo {ref}",
        "dec_greeting": "Žal tega naročila ne moremo sprejeti.",
        "dec_body": "Pogodba ni sklenjena in plačati vam ni treba ničesar. Če imate vprašanje, odgovorite na to sporočilo.",
        "dec_reason": "Razlog",
        "lap_subject": "Vaše povpraševanje za naročilo {ref} je prenehalo veljati",
        "lap_greeting": "Žal vašega naročila nismo potrdili pravočasno.",
        "lap_body": "Naročilo je prenehalo veljati in plačati vam ni treba ničesar. Če motorje še želite, odgovorite na to sporočilo ali naročite znova.",
        "back_subject": "Umaknili ste povpraševanje za naročilo",
        "back_greeting": "Umaknili ste povpraševanje za naročilo.",
        "back_body": "Naročila še nismo potrdili, zato pogodba ni sklenjena in plačati vam ni treba ničesar.",
        "back_check": (
            "Tega naročila še nismo potrdili, zato ga lahko še umaknete. Sporočilo je bilo "
            "poslano brez vaše povezave do naročila, zato najprej preverimo, ali ste ga poslali "
            "vi. Če ste ga, to potrdite po e-pošti na sales@emotres.com; velja spodaj navedeni "
            "čas. Če ga niste, nam to prav tako sporočite: do takrat ostane naročilo odprto."
        ),
        "confirm_view": "Oglejte si naročilo",
        "confirm_proforma": "Predračun",
        "confirm_card": "Plačajte s kartico ali z bančnim nakazilom",
        "paid_on": "Plačano s kartico dne {date}. Plačati ni treba ničesar več.",
        "paid_subject": "Prejeli smo plačilo za naročilo eMotres {ref}",
        "paid_body": "Prejeli smo vaše plačilo. Račun vam pošljemo po e-pošti.",
        "paid_amount": "Plačani znesek",
        "commercial_subject": "Račun {number} za vaše naročilo eMotres {ref}",
        "commercial_body": "V prilogi je naš račun {number}.",
        "credit_note_subject": "Dobropis {number} za vaše naročilo eMotres {ref}",
        "credit_note_body": "V prilogi je naš dobropis {number}.",
        "advance_subject": "Račun za predplačilo {number} za vaše naročilo eMotres {ref}",
        "advance_body": "V prilogi je naš račun za predplačilo {number}. Potrjuje prejeto plačilo; po njem ni treba plačati ničesar več.",
        "advance_credit_subject": "Dobropis {number} k računu za predplačilo, naročilo eMotres {ref}",
        "advance_credit_body": "V prilogi je naš dobropis {number} k računu za predplačilo.",
        "proforma_subject": "Nov predračun {number} za vaše naročilo eMotres {ref}",
        "proforma_body": "Priloženi predračun {number} nadomešča prejšnjega. Če še niste plačali, uporabite samo tega.",
        "shipped_subject": "Vaše naročilo eMotres {ref} je na poti",
        "shipped_body": "Vaš paket smo predali kurirski službi.",
        "shipped_carrier": "Kurirska služba",
        "shipped_tracking": "Številka za sledenje",
        "shipped_track": "Sledite paketu",
        "capital": "Osnovni kapital",
        "country": "Slovenija",
    },
    "zh": {
        "proforma": "形式发票",
        "not_invoice": "这是形式发票（付款通知），并非税务发票。收到付款后我们将开具正式发票。",
        "issued": "开具日期",
        "valid_until": "有效期至",
        "reference": "订单编号",
        "seller": "卖方",
        "buyer": "买方",
        "reg_no": "公司注册号",
        "vat_id": "增值税号",
        "wd_subject": "已收到您的撤约通知 —— 订单",
        "wd_title": "撤销合同 —— 收讫确认",
        "wd_greeting": "我们已收到您的撤约通知。",
        "wd_body": (
            "兹确认我们已收到您撤销合同的通知。以下是您提交的内容，以及我们收到的日期和时间。"
            "您无需再做任何事情，撤约即已生效。"
        ),
        "wd_business": (
            "兹确认我们已收到您取消订单的请求。此订单以企业身份下达，而无理由撤约权仅适用于消费者。"
            "仅提出请求并不终止合同：我们将以书面形式答复是否可以取消。"
        ),
        "wd_business_subject": "已收到取消请求 —— 订单",
        "wd_business_greeting": "我们已收到您的取消请求。",
        "wd_submitted": "收到时间",
        "wd_decl": (
            "本人特此通知，本人撤销关于以下货物的买卖合同：{items}。"
            "订单 {ref}，下单日期 {date}。消费者：{name}。"
        ),
        "wd_decl_note": " 客户补充说明：{note}",
        "wd_statement": "您提交的内容",
        "wd_next": "后续流程",
        "wd_next_body": (
            "若电机尚未发货，我们将终止发货并退款。若已发货，请在本通知后 14 天内寄回，"
            "退货运费由您承担。我们将在收到本通知后 14 天内按您原付款方式退款，"
            "并可能等待电机寄回或您提供寄出凭证后再退。运费按我们的标准运费退还。"
        ),
        "description": "品名",
        "qty": "数量",
        "unit_net": "单价（不含税）",
        "line_net": "金额（不含税）",
        "delivery": "运费",
        "goods_net": "货品（不含税）",
        "vat": "增值税",
        "total": "应付合计",
        "payment": "付款",
        "pay_by_transfer": "请通过银行转账支付至以下账户，并在汇款备注中注明订单编号。",
        "pay_pending": "付款说明将通过邮件发送给您。我们不会自动扣款。",
        "holder": "账户名称",
        "bank": "开户行",
        "iban": "IBAN",
        "bic": "BIC/SWIFT",
        "payment_ref": "汇款备注",
        "lead_time": "交期",
        "questions": "订单相关问题请联系",
        "exempt_eu": (
            "免征增值税 —— 欧盟内部货物供应，依据欧盟理事会第 2006/112/EC 号指令第 138(1) 条"
            "（斯洛文尼亚 ZDDV-1 第 46 条第 1 款）。增值税由收货方申报。"
        ),
        "exempt_export": (
            "免征增值税 —— 货物出口，依据欧盟理事会第 2006/112/EC 号指令第 146 条"
            "（斯洛文尼亚 ZDDV-1 第 52 条第 1 款）。目的国的进口关税及当地税费由买方承担。"
        ),
        "confirm_subject": "您的 eMotres 订单 {ref}",
        "confirm_greeting": "谢谢，我们确认您的订单。",
        "confirm_body": "我们尚未收取任何款项。请在收到本邮件后 {days} 天内付款，银行信息见形式发票。",
        "terms_note": "您的订单适用我们的条款与条件（版本 {version}）。副本附后，请保存此邮件。",
        "reg_company": "公司注册号",
        "req_subject": "已收到您的订购申请 {ref}",
        "req_greeting": "谢谢，我们已收到您的订购申请。",
        "req_body": (
            "销售人员将进行审核，并通常在两个工作日内通过邮件答复。请暂勿付款："
            "我们确认后将随附形式发票，合同自我们确认时成立。"
        ),
        "dec_subject": "您的订购申请 {ref}",
        "dec_greeting": "很抱歉，我们无法接受此订单。",
        "dec_body": "合同未成立，您无需支付任何款项。如有疑问，请直接回复此邮件。",
        "dec_reason": "原因",
        "lap_subject": "您的订购申请 {ref} 已失效",
        "lap_greeting": "很抱歉，我们未能及时确认您的订单。",
        "lap_body": "该订单已失效，您无需支付任何款项。如仍需要电机，请回复此邮件或重新下单。",
        "back_subject": "您已撤回订购申请",
        "back_greeting": "您已撤回订购申请。",
        "back_body": "我们尚未确认该订单，因此合同未成立，您无需支付任何款项。",
        "back_check": (
            "我们尚未确认此订单，您仍可撤回。该消息并非通过您的订单链接发送，因此我们先核实是否由您本人发送。"
            "如确由您发送，请发送邮件至 sales@emotres.com 确认，以下列时间为准；如非您发送，也请邮件告知。"
            "在此之前，订单保持有效。"
        ),
        "confirm_view": "查看您的订单",
        "confirm_proforma": "形式发票",
        "capital": "注册资本",
        "country": "斯洛文尼亚",
        "confirm_card": "银行卡支付或银行转账",
        "paid_on": "已于 {date} 通过银行卡付款，无需再支付任何款项。",
        "paid_subject": "已收到您的 eMotres 订单 {ref} 的付款",
        "paid_body": "我们已收到您的付款。正式发票将通过邮件发送给您。",
        "paid_amount": "已付金额",
        "commercial_subject": "您的 eMotres 订单 {ref} 的发票 {number}",
        "commercial_body": "附件为我方发票 {number}。",
        "credit_note_subject": "您的 eMotres 订单 {ref} 的贷项通知单 {number}",
        "credit_note_body": "附件为我方贷项通知单 {number}。",
        "advance_subject": "您的 eMotres 订单 {ref} 的预付款发票 {number}",
        "advance_body": "附件为我方预付款发票 {number}。该发票确认我方已收到您的付款，您无需再为此付款。",
        "advance_credit_subject": "您的 eMotres 订单 {ref} 的预付款发票贷项通知单 {number}",
        "advance_credit_body": "附件为我方针对预付款发票的贷项通知单 {number}。",
        "proforma_subject": "您的 eMotres 订单 {ref} 的新形式发票 {number}",
        "proforma_body": "附件中的形式发票 {number} 取代此前发送的形式发票。如尚未付款，请仅使用此份。",
        "shipped_subject": "您的 eMotres 订单 {ref} 已发货",
        "shipped_body": "您的包裹已交付快递公司。",
        "shipped_carrier": "快递公司",
        "shipped_tracking": "运单号",
        "shipped_track": "查询包裹",
    },
}


HTML_LANG = {"en": "en", "sl": "sl", "zh": "zh-CN"}
URL_PREFIX = {"en": "", "sl": "/sl", "zh": "/zh"}


def order_link(ref: str, token: str, lang: str) -> str:
    return f"{SITE_URL}{URL_PREFIX.get(lang, '')}/order/?ref={ref}&token={token}"


def company_line(lang: str) -> str:
    """The company particulars that ZGD-1 art. 45 wants on business letters."""
    t = T[lang]
    parts = [
        f"{SELLER['name']}, {SELLER['street']}, {SELLER['city']}, {t['country']}",
        SELLER["court"],
        f"{t['reg_no']}: {SELLER['reg']}",
        f"{t['vat_id']}: {SELLER['vat']}",
        f"{t['capital']}: {_eur(SELLER['capital_cents'], lang)}",
    ]
    return " · ".join(p for p in parts if p)


def exemption_note(kind: str, lang: str) -> str:
    """The clause that has to appear on a document charging no VAT."""
    t = T[lang]
    if kind == "eu-business-reverse-charge":
        return t["exempt_eu"]
    if kind == "export":
        return t["exempt_export"]
    return ""


# --------------------------------------------------------------------------
# Rendering
# --------------------------------------------------------------------------


def _eur(cents: int, lang: str = "en") -> str:
    sign = "-" if cents < 0 else ""
    cents = abs(int(cents))
    if lang == "sl":  # 13.000,00 €
        return f"{sign}{cents // 100:,}".replace(",", ".") + f",{cents % 100:02d} €"
    return f"{sign}€{cents // 100}.{cents % 100:02d}"


def _esc(value) -> str:
    return html.escape("" if value is None else str(value))


def _address_lines(customer: dict, lang: str = "en") -> list[str]:
    address = customer.get("address") or {}
    lines = [customer.get("company") or customer.get("name") or ""]
    if customer.get("company") and customer.get("name"):
        lines.append(customer["name"])
    for key in ("line1", "line2"):
        if address.get(key):
            lines.append(address[key])
    town = " ".join(x for x in (address.get("postcode"), address.get("city")) if x)
    if town:
        lines.append(town)
    if address.get("country"):
        lines.append(country_name(address["country"], lang))
    if customer.get("vatId"):
        lines.append(f"{T[lang]['vat_id']}: {customer['vatId']}")
    if customer.get("registrationNumber"):
        lines.append(f"{T[lang]['reg_company']}: {customer['registrationNumber']}")
    return [l for l in lines if l]


def proforma_html(order: dict, lang: str = "en", title_for=None) -> str:
    """
    One self-contained page. No scripts, no external requests, prints well.

    `title_for(sku, lang)` lets the caller supply the product's name in the
    document's language; the order line keeps the title it was sold under,
    which is the English one. Without it the stored title is used.
    """
    lang = lang if lang in T else "en"
    t = T[lang]
    customer = order.get("customer") or {}
    created = order.get("confirmedAt") or order.get("createdAt") or ""
    try:
        issued = datetime.fromisoformat(created.replace("Z", "+00:00"))
    except ValueError:
        issued = datetime.now(timezone.utc)
    valid_until = issued + timedelta(days=PROFORMA_VALID_DAYS)

    rows = []
    for line in order.get("lines", []):
        qty = line.get("quantity", 1)
        net = line.get("net_cents", line.get("netCents", 0))
        unit = net // qty if qty else net
        title = line.get("title")
        if title_for:
            title = title_for(line.get("sku"), lang) or title
        rows.append(
            f"<tr><td>{_esc(title)}<br><span class=sku>"
            f"{_esc(line.get('sku'))}</span></td>"
            f"<td class=num>{qty}</td>"
            f"<td class=num>{_eur(unit, lang)}</td>"
            f"<td class=num>{_eur(net, lang)}</td></tr>"
        )

    shipping = order.get("shipping") or {}
    if shipping.get("netCents"):
        rows.append(
            f"<tr><td>{_esc(t['delivery'])}"
            + (f" <span class=sku>{_esc(service_name(shipping.get('service'), lang))}</span>" if shipping.get("service") else "")
            + f"</td><td class=num>1</td><td class=num>{_eur(shipping['netCents'], lang)}</td>"
            f"<td class=num>{_eur(shipping['netCents'], lang)}</td></tr>"
        )

    treatment = order.get("vatTreatment") or {}
    note = exemption_note(treatment.get("kind", ""), lang)
    rate_bp = treatment.get("rateBp")
    vat_label = t["vat"] if not rate_bp else f"{t['vat']} {rate_bp / 100:g}%"

    paid_at = (order.get("payment") or {}).get("paidAt")
    if paid_at:
        pay_block = f"<p>{_esc(t['paid_on'].format(date=paid_at[:10]))}</p>"
    elif bank_configured():
        pay_block = (
            f"<p>{_esc(t['pay_by_transfer'])}</p><table class=kv>"
            f"<tr><th>{_esc(t['holder'])}</th><td>{_esc(BANK['holder'])}</td></tr>"
            + (f"<tr><th>{_esc(t['bank'])}</th><td>{_esc(BANK['name'])}</td></tr>" if BANK["name"] else "")
            + f"<tr><th>{_esc(t['iban'])}</th><td>{_esc(BANK['iban'])}</td></tr>"
            + (f"<tr><th>{_esc(t['bic'])}</th><td>{_esc(BANK['bic'])}</td></tr>" if BANK["bic"] else "")
            + f"<tr><th>{_esc(t['payment_ref'])}</th><td>{_esc(order.get('reference'))}</td></tr>"
            "</table>"
        )
    else:
        pay_block = f"<p>{_esc(t['pay_pending'])}</p>"

    seller_lines = "<br>".join(
        _esc(x)
        for x in filter(None, (
            SELLER["name"], SELLER["street"], f"{SELLER['city']}, {t['country']}",
            f"{t['reg_no']}: {SELLER['reg']}", f"{t['vat_id']}: {SELLER['vat']}",
            f"{t['capital']}: {_eur(SELLER['capital_cents'], lang)}", SELLER["court"],
        ))
    )
    buyer_lines = "<br>".join(_esc(x) for x in _address_lines(customer, lang)) or "&mdash;"

    return f"""<!DOCTYPE html>
<html lang="{HTML_LANG[lang]}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{_esc(t['proforma'])} {_esc(order.get('reference'))}</title>
<style>
 body {{ font: 14px/1.5 -apple-system, "Segoe UI", system-ui, sans-serif; color: #111;
        max-width: 760px; margin: 2rem auto; padding: 0 1.5rem; }}
 h1 {{ font-size: 1.5rem; margin: 0 0 .25rem; }}
 .muted {{ color: #666; font-size: .85rem; }}
 .cols {{ display: flex; gap: 2.5rem; margin: 1.5rem 0; }}
 .cols > div {{ flex: 1; }}
 h2 {{ font-size: .8rem; text-transform: uppercase; letter-spacing: .06em;
       color: #666; margin: 0 0 .4rem; }}
 table {{ width: 100%; border-collapse: collapse; margin: 1rem 0; }}
 th, td {{ text-align: left; padding: .5rem .4rem; border-bottom: 1px solid #e5e5e5;
           vertical-align: top; }}
 .num {{ text-align: right; white-space: nowrap; }}
 .sku {{ color: #777; font-size: .8rem; }}
 .totals td {{ border: none; padding: .2rem .4rem; }}
 .totals .grand td {{ border-top: 2px solid #111; font-weight: 700; font-size: 1.1rem;
                      padding-top: .5rem; }}
 .kv th {{ width: 11rem; font-weight: 600; border: none; }}
 .kv td {{ border: none; }}
 .note {{ background: #f6f6f4; border-left: 3px solid #999; padding: .75rem 1rem;
          margin: 1rem 0; }}
 footer {{ margin-top: 2.5rem; color: #666; font-size: .85rem; }}
 @media print {{ body {{ margin: 0; max-width: none; }} }}
</style>
<h1>{_esc(t['proforma'])}</h1>
<p class="muted">{_esc(t['reference'])}: <strong>{_esc(order.get('reference'))}</strong>
 &middot; {_esc(t['issued'])}: {issued:%Y-%m-%d}
 &middot; {_esc(t['valid_until'])}: {valid_until:%Y-%m-%d}</p>
<div class="note">{_esc(t['not_invoice'])}</div>
<div class="cols">
  <div><h2>{_esc(t['seller'])}</h2>{seller_lines}</div>
  <div><h2>{_esc(t['buyer'])}</h2>{buyer_lines}</div>
</div>
<table>
 <thead><tr>
  <th>{_esc(t['description'])}</th>
  <th class=num>{_esc(t['qty'])}</th>
  <th class=num>{_esc(t['unit_net'])}</th>
  <th class=num>{_esc(t['line_net'])}</th>
 </tr></thead>
 <tbody>{''.join(rows)}</tbody>
</table>
<table class="totals">
 <tr><td>{_esc(t['goods_net'])}</td>
     <td class=num>{_eur(order.get('netCents', 0) - shipping.get('netCents', 0), lang)}</td></tr>
 <tr><td>{_esc(t['delivery'])}</td><td class=num>{_eur(shipping.get('netCents', 0), lang)}</td></tr>
 <tr><td>{_esc(vat_label)}</td><td class=num>{_eur(order.get('vatCents', 0), lang)}</td></tr>
 <tr class="grand"><td>{_esc(t['total'])}</td>
     <td class=num>{_eur(order.get('grossCents', 0), lang)}</td></tr>
</table>
{f'<div class="note">{_esc(note)}</div>' if note else ''}
<h2>{_esc(t['payment'])}</h2>
{pay_block}
<footer>{_esc(t['questions'])}: {_esc(SELLER['email'])} &middot; {_esc(SELLER['web'])}</footer>
</html>
"""


def withdrawal_statement(
    order: dict, name: str, note: str, lang: str = "en", title_for=None
) -> str:
    """The consumer's declaration, in the words art. 138 asks for."""
    lang = lang if lang in T else "en"
    t = T[lang]
    items = "; ".join(
        f"{(title_for(l.get('sku'), lang) if title_for else None) or l.get('title')}"
        f" x {l.get('quantity')}"
        for l in order.get("lines", [])
    )
    text = t["wd_decl"].format(
        items=items, ref=order.get("reference", ""),
        date=str(order.get("createdAt", ""))[:10], name=name,
    )
    if note:
        text += t["wd_decl_note"].format(note=note)
    return text


def withdrawal_receipt(
    order: dict, withdrawal: dict, lang: str = "en"
) -> tuple[str, str, str]:
    """
    (subject, plain text, html) for the confirmation art. 138.a(4) requires.

    It has one job and must do it exactly: repeat the content of the notice
    and the date and time of its submission, on a durable medium. The customer
    keeps this; it is their proof that they withdrew in time, and the burden of
    proving that is on them (art. 138(4)).
    """
    lang = lang if lang in T else "en"
    t = T[lang]
    ref = order.get("reference", "")
    submitted = str(withdrawal.get("submittedAt", "")).replace("T", " ")[:19] + " UTC"
    statement = withdrawal.get("statement", "")
    statutory = withdrawal.get("statutory", True)

    # A business has asked, not withdrawn: its receipt must not say otherwise.
    paragraphs = [t["wd_body"] if statutory else t["wd_business"]]
    greeting = t["wd_greeting"] if statutory else t["wd_business_greeting"]
    subject = t["wd_subject"] if statutory else t["wd_business_subject"]
    if withdrawal.get("takenBack"):
        paragraphs, greeting, subject = [t["back_body"]], t["back_greeting"], t["back_subject"]
    elif withdrawal.get("toCheck"):
        paragraphs = [t["back_check"]]

    text = "\n".join(
        [
            greeting, "",
            *[p for para in paragraphs for p in (para, "")],
            f"{t['reference']}: {ref}",
            f"{t['wd_submitted']}: {submitted}",
            "",
            f"{t['wd_statement']}:",
            statement,
            "",
            f"{t['wd_next']}: {t['wd_next_body']}" if statutory else "",
            "",
            company_line(lang),
        ]
    )

    extra = "".join(f"<p>{_esc(p)}</p>" for p in paragraphs)
    next_block = (
        f"<h3 style='font-size:14px'>{_esc(t['wd_next'])}</h3>"
        f"<p>{_esc(t['wd_next_body'])}</p>"
    ) if statutory else ""
    html_body = f"""<!DOCTYPE html><html><meta charset="utf-8">
<body style="font:14px/1.6 -apple-system,'Segoe UI',system-ui,sans-serif;color:#111">
<p><strong>{_esc(greeting)}</strong></p>
{extra}
<p>{_esc(t['reference'])}: <strong>{_esc(ref)}</strong><br>
{_esc(t['wd_submitted'])}: <strong>{_esc(submitted)}</strong></p>
<h3 style="font-size:14px">{_esc(t['wd_statement'])}</h3>
<blockquote style="margin:0;padding:.6rem 1rem;background:#f6f6f4;border-left:3px solid #999">
{_esc(statement)}</blockquote>
{next_block}
<p style="color:#666;font-size:12px">{_esc(company_line(lang))}</p>
</body></html>"""
    return f"{subject} {ref}", text, html_body


def service_name(code: str | None, lang: str = "en") -> str:
    """The carrier's service code in words a customer reads; unknown codes as they are."""
    names = SERVICE_NAMES.get(str(code or ""))
    return names[{"zh": 1, "sl": 2}.get(lang, 0)] if names else str(code or "")


def shipped_email(
    order: dict, shipment: dict, lang: str = "en", token: str = ""
) -> tuple[str, str, str]:
    """(subject, plain text, html) for the mail sent when the courier has the parcel."""
    lang = lang if lang in T else "en"
    t = T[lang]
    ref = order.get("reference", "")
    order_url = order_link(ref, token, lang)

    facts = [(t["reference"], ref)]
    if shipment.get("carrier"):
        facts.append((t["shipped_carrier"], shipment["carrier"]))
    if shipment.get("trackingNo"):
        facts.append((t["shipped_tracking"], shipment["trackingNo"]))
    links = [(t["confirm_view"], order_url)]
    if shipment.get("trackingUrl"):
        links.insert(0, (t["shipped_track"], shipment["trackingUrl"]))

    text = "\n".join([
        t["shipped_body"], "",
        *[f"{k}: {v}" for k, v in facts], "",
        *[f"{k}: {v}" for k, v in links], "",
        company_line(lang),
    ])
    facts_html = "<br>".join(f"{_esc(k)}: <strong>{_esc(v)}</strong>" for k, v in facts)
    links_html = "<br>".join(f'<a href="{_esc(v)}">{_esc(k)}</a>' for k, v in links)
    html_body = f"""<!DOCTYPE html><html><meta charset="utf-8">
<body style="font:14px/1.6 -apple-system,'Segoe UI',system-ui,sans-serif;color:#111">
<p><strong>{_esc(t['shipped_body'])}</strong></p>
<p>{facts_html}</p>
<p>{links_html}</p>
<p style="color:#666">{_esc(company_line(lang))}</p>
</body></html>"""
    return t["shipped_subject"].format(ref=ref), text, html_body


def payment_email(order: dict, lang: str = "en", token: str = "") -> tuple[str, str, str]:
    """(subject, plain text, html) for the mail sent when a card payment arrived."""
    lang = lang if lang in T else "en"
    t = T[lang]
    ref = order.get("reference", "")
    order_url = order_link(ref, token, lang)
    amount = _eur(order.get("grossCents", 0), lang)
    text = "\n".join([
        t["paid_body"], "",
        f"{t['reference']}: {ref}", f"{t['paid_amount']}: {amount}", "",
        f"{t['confirm_view']}: {order_url}", "",
        company_line(lang),
    ])
    html_body = f"""<!DOCTYPE html><html><meta charset="utf-8">
<body style="font:14px/1.6 -apple-system,'Segoe UI',system-ui,sans-serif;color:#111">
<p><strong>{_esc(t['paid_body'])}</strong></p>
<p>{_esc(t['reference'])}: <strong>{_esc(ref)}</strong><br>
{_esc(t['paid_amount'])}: <strong>{_esc(amount)}</strong></p>
<p><a href="{_esc(order_url)}">{_esc(t['confirm_view'])}</a></p>
<p style="color:#666">{_esc(company_line(lang))}</p>
</body></html>"""
    return t["paid_subject"].format(ref=ref), text, html_body


def document_email(order: dict, kind: str, number: str, lang: str = "en",
                   token: str = "") -> tuple[str, str, str]:
    """(subject, text, html) for a paper of the ERP; the kinds are ERP_PAPERS plus proforma."""
    lang = lang if lang in T else "en"
    t = T[lang]
    ref = order.get("reference", "")
    body = t[f"{kind}_body"].format(number=number)
    link = order_link(ref, token, lang)
    text = "\n".join([body, "", f"{t['reference']}: {ref}", "",
                      f"{t['confirm_view']}: {link}", "", company_line(lang)])
    html_body = f"""<!DOCTYPE html><html><meta charset="utf-8">
<body style="font:14px/1.6 -apple-system,'Segoe UI',system-ui,sans-serif;color:#111">
<p>{_esc(body)}</p>
<p>{_esc(t['reference'])}: <strong>{_esc(ref)}</strong></p>
<p><a href="{_esc(link)}">{_esc(t['confirm_view'])}</a></p>
<p style="color:#666">{_esc(company_line(lang))}</p>
</body></html>"""
    return t[f"{kind}_subject"].format(ref=ref, number=number), text, html_body


def _plain(markdown: str) -> str:
    """The terms as plain text: no asterisks, links written out."""
    text = re.sub(r"\[([^\]]+)\]\((/[^)]+)\)", rf"\1 ({SITE_URL}\2)", markdown)
    return re.sub(r"^#+ ", "", text.replace("*", ""), flags=re.M).strip()


def _terms_html(markdown: str) -> str:
    out = []
    for block in markdown.strip().split("\n\n"):
        body = _esc(block)
        body = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", body)
        body = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", body)
        body = re.sub(r"\[([^\]]+)\]\((/[^)]+)\)", rf'<a href="{SITE_URL}\2">\1</a>', body)
        if body.startswith("#"):
            out.append(f"<h3>{body.lstrip('# ')}</h3>")
        else:
            out.append("<p>" + body.replace("\n", "<br>") + "</p>")
    return "".join(out)


def confirmation_email(
    order: dict, lang: str = "en", token: str = "", title_for=None, by_card: bool = False,
    terms: str = "",
) -> tuple[str, str, str]:
    """(subject, plain text, html) for our acceptance of an order.

    With this mail the contract is made (Terms, section 5), and it carries the
    text of the terms the buyer accepted: a copy they can keep."""
    lang = lang if lang in T else "en"
    t = T[lang]
    ref = order.get("reference", "")
    order_url = order_link(ref, token, lang)
    note = t["terms_note"].format(version=order.get("termsVersion")) if terms else ""
    # With cards on, the order page is where the customer pays; say so.
    view = t["confirm_card"] if by_card else t["confirm_view"]
    proforma_url = f"{SITE_URL}/api/shop/orders/{ref}/proforma?token={token}&lang={lang}"

    lines = [
        f"{(title_for(l.get('sku'), lang) if title_for else None) or l.get('title')}"
        f" x {l.get('quantity')}  {_eur(l.get('gross_cents', l.get('grossCents', 0)), lang)}"
        for l in order.get("lines", [])
    ]
    shipping = order.get("shipping") or {}
    if shipping.get("grossCents"):
        lines.append(f"{t['delivery']}  {_eur(shipping['grossCents'], lang)}")

    text = "\n".join(
        [
            t["confirm_greeting"],
            "",
            t["confirm_body"].format(days=PROFORMA_VALID_DAYS),
            "",
            f"{t['reference']}: {ref}",
            *lines,
            f"{t['total']}: {_eur(order.get('grossCents', 0), lang)}",
            "",
            f"{view}: {order_url}",
            f"{t['confirm_proforma']}: {proforma_url}",
            "",
            company_line(lang),
            *(["", note, "", "-" * 60, "", _plain(terms)] if terms else []),
        ]
    )

    body_rows = "".join(f"<tr><td>{_esc(l)}</td></tr>" for l in lines)
    html_body = f"""<!DOCTYPE html><html><meta charset="utf-8">
<body style="font:14px/1.6 -apple-system,'Segoe UI',system-ui,sans-serif;color:#111">
<p><strong>{_esc(t['confirm_greeting'])}</strong></p>
<p>{_esc(t['confirm_body'].format(days=PROFORMA_VALID_DAYS))}</p>
<p>{_esc(t['reference'])}: <strong>{_esc(ref)}</strong></p>
<table style="border-collapse:collapse">{body_rows}</table>
<p><strong>{_esc(t['total'])}: {_eur(order.get('grossCents', 0), lang)}</strong></p>
<p><a href="{_esc(order_url)}">{_esc(view)}</a><br>
<a href="{_esc(proforma_url)}">{_esc(t['confirm_proforma'])}</a></p>
<p style="color:#666">{_esc(company_line(lang))}</p>
{f'<p>{_esc(note)}</p><hr>{_terms_html(terms)}' if terms else ''}
</body></html>"""

    return t["confirm_subject"].format(ref=ref), text, html_body


def _order_rows(order: dict, lang: str, title_for=None) -> list[str]:
    rows = [
        f"{(title_for(l.get('sku'), lang) if title_for else None) or l.get('title')}"
        f" x {l.get('quantity')}  {_eur(l.get('gross_cents', 0), lang)}"
        for l in order.get("lines", [])
    ]
    shipping = order.get("shipping") or {}
    if shipping.get("grossCents"):
        rows.append(f"{T[lang]['delivery']}  {_eur(shipping['grossCents'], lang)}")
    return rows


def request_email(
    order: dict, lang: str = "en", token: str = "", kind: str = "received",
    reason: str = "", title_for=None,
) -> tuple[str, str, str]:
    """(subject, text, html) for an order that waits for sales ("received"), that
    sales did not accept ("declined") or did not answer in time ("lapsed")."""
    lang = lang if lang in T else "en"
    t = T[lang]
    ref = order.get("reference", "")
    kind = {"received": "req", "declined": "dec", "lapsed": "lap"}[kind]
    rows = _order_rows(order, lang, title_for)
    total = f"{t['total']}: {_eur(order.get('grossCents', 0), lang)}"
    why = f"{t['dec_reason']}: {reason}" if reason else ""
    link = order_link(ref, token, lang)
    text = "\n".join([
        t[f"{kind}_greeting"], "", t[f"{kind}_body"], *([why] if why else []), "",
        f"{t['reference']}: {ref}", *rows, total, "",
        f"{t['confirm_view']}: {link}", "", company_line(lang),
    ])
    html_body = f"""<!DOCTYPE html><html><meta charset="utf-8">
<body style="font:14px/1.6 -apple-system,'Segoe UI',system-ui,sans-serif;color:#111">
<p><strong>{_esc(t[kind + '_greeting'])}</strong></p>
<p>{_esc(t[kind + '_body'])}</p>
{f'<p>{_esc(why)}</p>' if why else ''}
<p>{_esc(t['reference'])}: <strong>{_esc(ref)}</strong><br>
{'<br>'.join(_esc(r) for r in rows)}<br><strong>{_esc(total)}</strong></p>
<p><a href="{_esc(link)}">{_esc(t['confirm_view'])}</a></p>
<p style="color:#666">{_esc(company_line(lang))}</p>
</body></html>"""
    return t[f"{kind}_subject"].format(ref=ref), text, html_body


# --------------------------------------------------------------------------
# For our own sales, in English
# --------------------------------------------------------------------------

PURPOSE_NAMES = {
    "integration": "builds the motors into its own products",
    "resale": "resells the motors unchanged",
    "own-use": "uses the motors itself",
}


def _staff_facts(order: dict) -> list[tuple[str, str]]:
    customer = order.get("customer") or {}
    country = (customer.get("address") or {}).get("country", "")
    kind = (order.get("vatTreatment") or {}).get("kind")
    why = ("Delivery outside the EU: check the buyer, the end use and the export papers."
           if kind == "export" else
           "The buyer is an end user in another EU country, where MOTRES is the packaging"
           " producer: check the registration there first.")
    return [
        ("Order", order.get("reference", "")),
        ("Why it waits", why),
        ("Company", customer.get("company", "")),
        ("VAT ID (valid in VIES)" if kind != "export" else "VAT ID (not checked)",
         customer.get("vatId") or "-"),
        ("Registration number", customer.get("registrationNumber") or "-"),
        ("Contact", f"{customer.get('name', '')}, {customer.get('email', '')}, {customer.get('phone', '')}"),
        ("Deliver to", ", ".join(_address_lines({"address": customer.get("address")}, "en"))
                       or country),
        ("Purpose", PURPOSE_NAMES.get(customer.get("purpose"), customer.get("purpose") or "-")),
        ("Used in", customer.get("application") or "-"),
        ("Note", customer.get("note") or "-"),
        ("Goods", "; ".join(_order_rows(order, "en"))),
        ("Total", f"{_eur(order.get('grossCents', 0))} (VAT {_eur(order.get('vatCents', 0))})"),
    ]


def _staff_notices(notices) -> list[tuple[str, str]]:
    return [(f"Taken back? Notice of {n['submitted_at'].replace('T', ' ')[:16]} UTC",
             f"{n['name']}, {n['email']}" + (f": {n['note']}" if n["note"] else ""))
            for n in notices]


NOTICE_ADVICE = (
    "Somebody has sent a notice that takes this order back, without the buyer's order link."
    " Ask the buyer at the contact above before you decide. If it was the buyer, the order is"
    " taken back: decline it and say so in the reason. If it was not, you can confirm the order.")


def staff_email(order: dict, link: str, notices=()) -> tuple[str, str, str]:
    facts = _staff_facts(order) + _staff_notices(notices)
    advice = [NOTICE_ADVICE, ""] if notices else []
    text = "\n".join([
        "An order waits for your decision. The buyer has not been asked to pay.", "",
        *[f"{k}: {v}" for k, v in facts], "", *advice,
        f"Confirm or decline: {link}",
        "Do not forward this mail: whoever has the link can decide.",
    ])
    rows = "".join(
        f"<tr><th style='text-align:left;vertical-align:top;padding:2px 14px 2px 0'>{_esc(k)}</th>"
        f"<td>{_esc(v)}</td></tr>" for k, v in facts)
    html_body = f"""<!DOCTYPE html><html><meta charset="utf-8">
<body style="font:14px/1.6 -apple-system,'Segoe UI',system-ui,sans-serif;color:#111">
<p><strong>An order waits for your decision.</strong> The buyer has not been asked to pay.</p>
<table>{rows}</table>
{"".join(f"<p><strong>{_esc(a)}</strong></p>" for a in advice if a)}
<p><a href="{_esc(link)}">Confirm or decline</a></p>
<p style="color:#666">Do not forward this mail: whoever has the link can decide.</p>
</body></html>"""
    company = (order.get("customer") or {}).get("company", "")
    what = "notice that takes it back" if notices else "waits for confirmation"
    subject = " ".join(f"Order {order.get('reference')} {what}: {company}".split())
    return subject, text, html_body


def staff_page(order: dict, key: str, in_erp: bool = False, notices=()) -> str:
    """The page behind that link. Opening it decides nothing; the buttons do.

    `in_erp`: the proforma is issued in the ERP, by a second person's click."""
    yes = ("Confirm: hand it to the ERP" if in_erp else "Confirm: send the proforma invoice")
    then = ("Now issue the proforma invoice on the ERP's Shop orders screen. The buyer gets it"
            " with our confirmation. Without it the order lapses five working days after it was"
            " placed." if in_erp else "The proforma invoice goes out by e-mail.")
    rows = "".join(f"<tr><th>{_esc(k)}</th><td>{_esc(v)}</td></tr>" for k, v in _staff_facts(order) + _staff_notices(notices))
    if order.get("status") == "awaiting_confirmation":
        warning = f"<p class='notice'>{_esc(NOTICE_ADVICE)}</p>" if notices else ""
        action = f"""{warning}<form method="post">
<input type="hidden" name="key" value="{_esc(key)}">
<input type="hidden" name="seen" value="{notices[-1]['id'] if notices else ''}">
<p><button name="decision" value="confirm">{yes}</button></p>
<hr><p><label>Reason, sent to the buyer (optional)<br>
<textarea name="reason" rows="3" cols="60" maxlength="1000"></textarea></label></p>
<p><button name="decision" value="decline" class="no">Decline</button></p></form>"""
    elif order.get("status") == "cancelled":
        action = ("<p><strong>This order has ended.</strong> It was declined, taken back by the"
                  " buyer, or not confirmed within five working days.</p>")
    else:
        if in_erp and order.get("confirmedAt"):
            then = "The buyer has our confirmation and the proforma invoice."
        action = f"<p><strong>Confirmed.</strong> {then}</p>"
    return f"""<!DOCTYPE html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Order {_esc(order.get('reference'))}</title>
<style>body{{font:15px/1.5 "Segoe UI",system-ui,sans-serif;max-width:760px;margin:2rem auto;padding:0 1rem;color:#111}}
th{{text-align:left;vertical-align:top;padding:.3rem 1rem .3rem 0;white-space:nowrap}}td{{padding:.3rem 0}}
button{{font:inherit;font-weight:700;padding:.7rem 1.2rem;border:0;border-radius:8px;background:#1d4ed8;color:#fff;cursor:pointer}}
.no{{background:#b91c1c}}.notice{{background:#fef3c7;border:1px solid #d97706;border-radius:8px;padding:.8rem 1rem}}textarea{{font:inherit;max-width:100%}}</style>
<h1>Order {_esc(order.get('reference'))}</h1><table>{rows}</table>{action}</html>"""

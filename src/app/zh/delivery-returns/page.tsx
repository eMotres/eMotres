import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: '配送与退货',
  alternates: {
    canonical: '/zh/delivery-returns/',
    languages: { en: '/delivery-returns/', 'zh-CN': '/zh/delivery-returns/' },
  },
  description: 'eMotres 电机的运输、配送、退货以及 14 天撤约权。',
};

export default function DeliveryReturnsPage() {
  return (
    <main className="bg-surface-primary min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h1 className="text-4xl font-extrabold text-text-primary mb-2">配送与退货</h1>
        <p className="text-sm text-text-secondary mb-10">最后更新：2026 年 12 月</p>

        <div className="prose prose-sm max-w-none space-y-8 text-text-secondary leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">配送</h2>

            <h3 className="font-semibold text-text-primary mb-2">交货周期</h3>
            <p>
              所有 eMotres 电机均在斯洛文尼亚卢布尔雅那<strong className="text-text-primary">按订单组装</strong>，没有现货库存。
              每款电机的交货周期在其产品页面和购物车中于您下单前即已标明 —— 目录电机约为
              <strong className="text-text-primary"> 1.5 至 2 个月</strong>。我们将在订单确认中确认预计发货日期。
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">承运商</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong className="text-text-primary">欧盟境内：</strong>发货后通常 2–5 个工作日</li>
              <li><strong className="text-text-primary">欧盟境外：</strong>快递，发货后通常 3–7 个工作日</li>
            </ul>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">运费</h3>
            <p>
              运费取决于重量、包裹尺寸和目的地。商店销售的电机，确切运费在结账时、下单之前即已报出，
              并在您的订单中单列一行。定制电机的运费随报价一并提供。
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">关税与进口税费</h3>
            <p>
              对于运往欧盟境外的货物，进口关税、税费及清关费用由
              <strong className="text-text-primary">买方承担</strong>。我们无法事先估算这些费用 ——
              请向您当地的海关部门查询。
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">物流追踪</h3>
            <p>订单发出后，我们会立即将运单号发送至您的邮箱。</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">退货与撤约权</h2>
            <p>
              适用哪条规则，取决于您以何种身份购买、购买了什么。以下三种情形各不相同，
              与其给一个对其中两种都不正确的笼统答案，我们宁愿讲清楚。
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">
              1. 您以消费者身份在商店购买了目录电机
            </h3>
            <p>
              您有 <strong className="text-text-primary">14 天的撤约期</strong>，自您本人（或您指定的、
              承运人以外的第三方）实际收到电机之日起算。您无需说明理由，也无需为自己的决定作任何解释。
            </p>
            <p className="mt-3">
              电机是在您下单后才组装的，这<strong className="text-text-primary">不会</strong>剥夺该项权利。
              斯洛文尼亚法律中的例外，针对的是按您本人的精确指示制作、并为您个人需求定制的商品 ——
              规格固定的目录电机两者皆非，因此本店销售的全部商品均适用该权利。
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-3">
              <li>
                <strong className="text-text-primary">如何通知我们：</strong>请使用
                <Link href="/zh/withdraw/" className="text-brand hover:underline">撤约页面</Link>
                —— 它会记录通知并立即向您发送书面确认，法定范本表格也在同一页面。
                任何其他明确的声明同样有效：发送邮件至{' '}
                <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>{' '}
                即可，以您发出的日期为准。
              </li>
              <li>
                <strong className="text-text-primary">寄回电机：</strong>在通知我们后 14 天内寄回。
                退货的直接运费由您承担。
              </li>
              <li>
                <strong className="text-text-primary">退款：</strong>自收到您的通知起 14 天内，
                按您原付款方式退还。我们可在电机寄回、或您提供已寄出的凭证之前暂缓退款。
              </li>
              <li>
                <strong className="text-text-primary">运费：</strong>按我们的标准运费退还。
                若您选择了比标准服务更快的方式，差额不予退还。
              </li>
              <li>
                <strong className="text-text-primary">拆检：</strong>您可以像在实体店一样拆封并查验电机。
                若因超出此限度的使用（带载运行、装机、改装）导致价值减损，我们可从退款中扣除该部分损失。
              </li>
            </ul>
            <p className="mt-3">
              以上依据斯洛文尼亚《消费者保护法》（ZVPot-1）第 134 至 143 条，该法实施欧盟第 2011/83/EU 号指令。
              本页面不限制上述权利；本页面若有与之冲突之处，以法律为准。
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">2. 您以企业身份购买</h3>
            <p>
              14 天撤约权属于消费者权利，不适用于企业采购。您仍然可以要求取消 —— 请使用同一个
              <Link href="/zh/withdraw/" className="text-brand hover:underline">页面</Link>，我们会专人回复。
              实际操作中，尚未投产的订单我们都会终止；如果取消得较晚，我们会如实说明其成本，
              而不是套用一个固定的违约金。
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">3. 按您的规格定制的电机</h3>
            <p>
              由我们按您的要求设计并绕制的电机，属于按您的精确指示制作、并为您的需求定制的商品，
              因此不适用撤约权（ZVPot-1 第 135 条）。这适用于开发项目和定制绕组 ——
              不适用于本网站上任何可以加入购物车的商品。此类订单的条款载于报价与合同中，
              并在投产前达成一致。
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">产品缺陷或运输损坏</h2>
            <p>
              与上述情形无关，且对消费者和企业同样适用：若电机到货时已损坏，或在
              <strong className="text-text-primary">一年保修期</strong>内发生故障，请尽快告知我们：
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>发送邮件至 <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>，并注明订单号</li>
              <li>附上缺陷的照片或视频</li>
              <li>描述故障现象与运行工况</li>
            </ul>
            <p className="mt-3">
              对于核实后的保修索赔，我们安排取件或更换，您无需承担费用。
              消费者另外享有针对不符合合同的商品的法定救济，期限为两年，不受我们保修条款的影响。
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">还有疑问？</h2>
            <p>
              如对配送或退货有任何疑问，请{' '}
              <Link href="/zh/contact-us" className="text-brand hover:underline">联系我们</Link>，
              或查看我们的 <Link href="/zh/faq" className="text-brand hover:underline">常见问题</Link>。
            </p>
          </section>

        </div>
      </div>
    </main>
  );
}

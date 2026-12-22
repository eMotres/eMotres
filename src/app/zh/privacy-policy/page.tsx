import { languageAlternates } from '@/i18n/locales';
import { Metadata } from 'next';
import CookieSettingsButton from '@/components/CookieSettingsButton';

export const metadata: Metadata = {
  title: '隐私政策',
  alternates: {
    canonical: '/zh/privacy-policy/',
    languages: languageAlternates('/privacy-policy/'),
  },
  description: 'MOTRES D.O.O. 隐私政策——我们如何依据 GDPR（通用数据保护条例）收集、使用并保护您的个人数据。',
};

export default function PrivacyPolicyPage() {
  return (
    <main className="bg-surface-primary min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h1 className="text-4xl font-extrabold text-text-primary mb-2">隐私政策</h1>
        <p className="text-sm text-text-secondary mb-10">最后更新：2026 年 12 月</p>

        <div className="prose prose-sm max-w-none space-y-8 text-text-secondary leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">1. 数据控制者</h2>
            <p>
              您的个人数据由 <strong className="text-text-primary">MOTRES d.o.o.</strong> 负责处理，地址：Kotnikova ulica 34, 1000 Ljubljana, Slovenia（欧盟）。<br />
              注册号：7255691000 · 增值税号：SI22399933<br />
              电子邮箱：<a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">2. 我们处理哪些数据、为何处理、保存多久</h2>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><strong className="text-text-primary">联系表单与询价表单。</strong>我们保存您的姓名、电子邮箱、主题、留言、表单类型及语言、提交时间、IP 地址、浏览器和设备类型（User-Agent）以及来源页面。我们使用您的留言回复您：若您要求我们采取与您订约前的措施，法律依据为 GDPR 第 6(1)(b) 条；对于其他咨询（包括代表公司提出的咨询），法律依据为我们回复咨询的合法利益（第 6(1)(f) 条）。技术数据用于防止表单被滥用，这同样属于我们的合法利益。咨询内容（包括邮件副本）的保存期不超过就该事项最后一次联系后 3 年，除非为履行法定义务或处理法律请求而需要更长时间。</li>
              <li><strong className="text-text-primary">订单与发票。</strong>若您向我们订购：履行订单和开具发票所需的数据，这是合同和税法的要求。法律依据：合同（第 6(1)(b) 条）和法定义务（第 6(1)(c) 条）。发票依据斯洛文尼亚税法，自其所属年度结束后保存 10 年。</li>
              <li><strong className="text-text-primary">服务器日志。</strong>您的 IP 地址、访问时间和请求的页面。用于运行网站和防范攻击。法律依据：合法利益（第 6(1)(f) 条）。网页服务器日志保存 14 天。表单服务的技术日志也可能包含 IP 地址，达到容量上限后会被覆盖，通常在一年之内。</li>
              <li><strong className="text-text-primary">Google Analytics 和 Google Ads。</strong>仅在您同意后使用，见第 3 条。</li>
            </ul>
            <p className="mt-3">
              您无需填写表单，也无需接受 Google Analytics 或 Google Ads，即可浏览本网站。服务器日志中的技术连接数据在任何情况下都会被处理。填写表单是自愿的；若缺少姓名、电子邮箱和留言，我们无法回复您。
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">3. Cookie、Google Analytics 与 Google Ads</h2>
            <p>
              您首次访问时，我们会询问是否可以使用两项 Google 服务。在您同意之前，其脚本不会加载，也不会设置任何 Cookie。您可以同意其中一项、两项或都不同意，网站功能不受影响。
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><strong className="text-text-primary">Google Analytics</strong> 让我们了解哪些页面被访问。它使用 <code>_ga</code> Cookie 区分浏览器，使用 <code>_ga_6BEVZ36QEB</code> Cookie 保持访问状态。有效期最长 2 年，再次访问时可能续期；您的浏览器可能会提前删除。Google 会收到您访问的页面、大致位置以及浏览器和设备数据。单个事件的数据在我们的账户中最长保存 14 个月。不涉及单个访客的汇总报告保存时间更长。</li>
              <li><strong className="text-text-primary">Google Ads</strong> 让我们了解通过广告到访的人是否发送了询价。它使用以 <code>_gcl_</code> 开头的 Cookie（例如 <code>_gcl_au</code>，以及点击广告后的 <code>_gcl_aw</code>），也可能使用以 <code>_gac_</code> 开头的 Cookie，有效期最长 90 天。它还可能在您浏览器的本地存储中保存条目 <code>_gcl_ls</code>，该条目会保留到您在此撤回同意或清除存储为止。Google 还会按其自身规则在其服务器上保存衡量数据。我们不用它向您展示个性化广告。</li>
            </ul>
            <p className="mt-3">
              法律依据：您的同意（GDPR 第 6(1)(a) 条及斯洛文尼亚《电子通信法》ZEKom-2 第 225 条）。您可以随时撤回对任一服务的同意：<CookieSettingsButton />。撤回后，我们会停止在本网站使用该服务，并删除其在本网站地址下保存的内容。这不会删除 Google 已收到的数据或 Google 自有域名上的 Cookie。撤回不影响此前基于您同意所进行处理的合法性。
            </p>
            <p className="mt-3">
              为记住您的选择，网站会在您浏览器的本地存储中保存一个条目 <code>emotres.consent.v1</code>，内容为您的答复及其时间。一年后我们会再次询问。
            </p>
            <p className="mt-3">
              英文联系页面提供 Google Maps 链接，本网站不会从中加载任何内容。若您点击该链接，则适用 Google 自己的隐私政策。
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">4. 谁会收到您的数据</h2>
            <p>
              我们不会出售或出租您的数据。以下各方在必要时会收到数据：
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li>Hetzner Online GmbH（德国）：本网站及其表单所在的服务器</li>
              <li>Google Ireland Limited：我们的电子邮件，以及在您同意后的 Google Analytics，均代表我们处理。对于 Google Ads（在您同意后），Google 对其自身的处理负责</li>
              <li>来自中文页面的询问：还包括我们在中国的合作伙伴，协助我们用中文答复</li>
              <li>快递公司：配送所需的姓名、地址和联系方式</li>
              <li>我们的会计和法律顾问（负有保密义务），以及法律要求时的公共机关</li>
            </ul>
            <p className="mt-3">
              Google 可能在欧洲经济区以外（包括美国）处理数据。对 Google LLC 适用欧盟委员会关于欧盟—美国数据隐私框架的充分性决定；在该决定不适用时，Google 的条款包含欧盟委员会的标准合同条款。详情见 <a href="https://policies.google.com/privacy/frameworks" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">Google 数据传输框架</a>。对于中国，目前没有充分性决定。我们仅为答复您在询问中提出的请求而转发来自中文页面的询问（GDPR 第 49(1)(b) 条）。
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">5. 您的权利</h2>
            <p>
              您可以要求访问、更正、删除您的数据，限制其处理，或获取机器可读格式的副本。您也可以随时撤回任何同意。
            </p>
            <p className="mt-3">
              <strong className="text-text-primary">反对权：您可以随时基于与您自身情况有关的理由，反对基于我们合法利益的处理。</strong>
            </p>
            <p className="mt-3">
              请写信至 <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>，我们将在一个月内答复。您也可以向斯洛文尼亚信息专员公署（<a href="https://www.ip-rs.si" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">ip-rs.si</a>）或您居住地的数据保护机构投诉。
            </p>
            <p className="mt-3">
              我们不会仅凭自动化方式（包括画像）作出对您产生法律效力或类似重大影响的决定。自动检查仅用于过滤垃圾信息和限制表单的提交频率。
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">6. 安全</h2>
            <p>
              与本网站的连接经过加密，只有因工作需要的人员才能访问您的数据。
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">7. 变更</h2>
            <p>
              如果我们改变数据处理方式，会更新本页面及顶部日期。如变更需要您的同意，我们会再次询问。
            </p>
          </section>

        </div>
      </div>
    </main>
  );
}

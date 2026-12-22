import { Metadata } from 'next';
import CookieSettingsButton from '@/components/CookieSettingsButton';

export const metadata: Metadata = {
  title: '隐私政策',
  alternates: {
    canonical: '/zh/privacy-policy/',
    languages: { en: '/privacy-policy/', 'zh-CN': '/zh/privacy-policy/' },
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
              <li><strong className="text-text-primary">联系表单与询价表单。</strong>您的姓名、电子邮箱、留言以及您填写的其他内容，连同提交时间、IP 地址、浏览器类型和来源页面。我们用这些数据回复您，并防止表单被滥用。法律依据：应您要求采取的订约前措施（GDPR 第 6(1)(b) 条），以及我们回复咨询和保障表单安全的合法利益（第 6(1)(f) 条）。自最后一次联系起最长保存 3 年。</li>
              <li><strong className="text-text-primary">订单与发票。</strong>履行订单和开具发票所需的数据。法律依据：合同（第 6(1)(b) 条）和法定义务（第 6(1)(c) 条）。发票依据斯洛文尼亚税务与会计法规保存 10 年。</li>
              <li><strong className="text-text-primary">服务器日志。</strong>您的 IP 地址、访问时间和请求的页面。用于运行网站和防范攻击。法律依据：合法利益（第 6(1)(f) 条）。日志约 14 天后删除。</li>
              <li><strong className="text-text-primary">Google Analytics 和 Google Ads。</strong>仅在您同意后使用，见第 3 条。</li>
            </ul>
            <p className="mt-3">
              浏览本网站无需提供任何数据。若不提供姓名和电子邮箱，我们无法回复表单。
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">3. Cookie、Google Analytics 与 Google Ads</h2>
            <p>
              您首次访问时，我们会询问是否可以使用两项 Google 服务。在您同意之前，其脚本不会加载，也不会设置任何 Cookie。您可以同意其中一项、两项或都不同意，网站功能不受影响。
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><strong className="text-text-primary">Google Analytics</strong> 让我们了解哪些页面被访问。它设置 <code>_ga</code> 和 <code>_ga_…</code> Cookie，有效期最长 2 年。Google 会收到您访问的页面、大致位置以及浏览器和设备数据。单次访问记录的保存期不超过 14 个月。</li>
              <li><strong className="text-text-primary">Google Ads</strong> 让我们了解通过广告到访的人是否发送了询价。它设置 <code>_gcl_au</code> Cookie；若您通过广告到访，还会设置其他以 <code>_gcl_</code> 开头的 Cookie。有效期最长 90 天。我们不用它向您展示个性化广告。</li>
            </ul>
            <p className="mt-3">
              法律依据：您的同意（GDPR 第 6(1)(a) 条及斯洛文尼亚《电子通信法》ZEKom-2 第 225 条）。您可以随时撤回同意：<CookieSettingsButton />。撤回后，我们会停用这两项服务，并删除其在本网站设置的 Cookie。撤回前的处理仍属合法。
            </p>
            <p className="mt-3">
              网站本身会在您的浏览器中保存少量信息（不是 Cookie）：您对上述服务的选择（一年后会再次询问），以及您使用商店时的购物车和订单链接。这些是您所要求的功能所必需的。
            </p>
            <p className="mt-3">
              英文联系页面上的地图由 Google Maps 提供，仅在您点击按钮后加载，届时 Google 会收到您的 IP 地址并可能设置 Cookie。
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">4. 谁会收到您的数据</h2>
            <p>
              我们不会出售或出租您的数据。以下公司代我们处理数据，或在必要时接收数据：
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li>Hetzner Online GmbH（德国）：本网站所在的服务器</li>
              <li>Google Ireland Limited：我们的电子邮件；在您同意后还包括 Analytics 和 Ads</li>
              <li>快递公司：配送所需的姓名、地址和联系方式</li>
              <li>我们的会计和法律顾问（负有保密义务），以及法律要求时的公共机关</li>
            </ul>
            <p className="mt-3">
              Google 也可能在美国处理数据。Google LLC 已通过欧盟—美国数据隐私框架认证，欧盟委员会认定该框架提供充分保护。详情见 <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">Google 隐私政策</a>。
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">5. 您的权利</h2>
            <p>
              您可以要求访问、更正、删除您的数据，限制其处理，或获取机器可读格式的副本。<strong className="text-text-primary">您可以随时反对基于我们合法利益的处理。</strong>您也可以随时撤回任何同意。
            </p>
            <p className="mt-3">
              请写信至 <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>，我们将在一个月内答复。您也可以向斯洛文尼亚信息专员公署（<a href="https://www.ip-rs.si" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">ip-rs.si</a>）或您居住地的数据保护机构投诉。
            </p>
            <p className="mt-3">
              我们不会仅凭自动化方式对您作出决定。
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

import { ArrowDown, ArrowUpRight, BookOpen, Check, Copy, Film, Heart, Home, Mail, Menu, MessageCircle, Music2, Send, X } from 'lucide-react'
import gsap from 'gsap'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useAuth, useScrollReveal } from '@/hooks'
import { SITE_CONFIG } from '@/config/site'
import { GithubIcon, LinkedinIcon, TechIcon } from '@/components/ui'
import { useContactForm } from '@/features/contact/hooks/useContactForm'
import { skillCategories } from '@/features/skills/data/skills'
import { isReducedMotion } from '@/animations'
import { CosmicBackground } from './CosmicBackground'
import { ContinueExperienceSection } from './ContinueExperienceSection'
import { LimitedDropSection } from './LimitedDropSection'
import { requestCinemaResume, requestMusicHistory } from '@/services/continueExperienceStorage'

const ComicReadingModal = lazy(() => import('@/features/entertainment').then((module) => ({ default: module.ComicReadingModal })))

const navigation = [
  { href: '#top', label: 'Trang chủ' },
  { href: '#about', label: 'Giới thiệu' },
  { href: '#projects', label: 'Dự án' },
  { href: '#entertainment', label: 'Giải trí' },
  { href: '#experience', label: 'Kinh nghiệm' },
  { href: '#skills', label: 'Kỹ năng' },
  { href: '#contact', label: 'Liên hệ' },
]
const currentYear = new Date().getFullYear()

function openPlatform(view: 'cinema' | 'music') {
  window.location.hash = `#${view}`
  window.dispatchEvent(new CustomEvent('kietfolio:navigate-view', { detail: { view } }))
}

function openProjectSupport() {
  window.dispatchEvent(new CustomEvent('kietfolio:open-donate-modal', { detail: { type: 'coffee' } }))
}

function openChatbot() {
  window.dispatchEvent(new CustomEvent('kietfolio:open-chatbot'))
}

function PortfolioContactForm() {
  const { user } = useAuth()
  const {
    formData,
    errors,
    isSubmitting,
    submitStatus,
    copied,
    handleChange,
    handleCopyEmail,
    handleSubmit,
  } = useContactForm(user, 'vi')

  return (
    <form className="portfolio-form" onSubmit={handleSubmit} noValidate>
      <div className="portfolio-form-grid">
        <label>Họ và tên<input name="name" value={formData.name} onChange={handleChange} autoComplete="name" required />{errors.name && <small>{errors.name}</small>}</label>
        <label>Email<input name="email" type="email" value={formData.email} onChange={handleChange} autoComplete="email" required />{errors.email && <small>{errors.email}</small>}</label>
      </div>
      <label>Chủ đề<input name="subject" value={formData.subject} onChange={handleChange} required />{errors.subject && <small>{errors.subject}</small>}</label>
      <label>Tin nhắn<textarea name="message" value={formData.message} onChange={handleChange} rows={4} required />{errors.message && <small>{errors.message}</small>}</label>
      <input className="portfolio-honeypot" name="honeypot" value={formData.honeypot} onChange={handleChange} tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {submitStatus === 'success' && <p className="portfolio-form-success" role="status">Tin nhắn đã được gửi. Cảm ơn anh/chị đã liên hệ!</p>}
      {submitStatus === 'error' && <p className="portfolio-form-error" role="alert">Chưa gửi được tin nhắn. Vui lòng kiểm tra thông tin và thử lại.</p>}
      <div className="portfolio-form-actions">
        <button className="portfolio-primary-button" type="submit" disabled={isSubmitting}>
          <Send size={15} /> {isSubmitting ? 'Đang gửi…' : 'Gửi tin nhắn'}
        </button>
        <button className="portfolio-copy-button" type="button" onClick={() => void handleCopyEmail(SITE_CONFIG.author.email)}>
          {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Đã sao chép email' : 'Sao chép email'}
        </button>
      </div>
    </form>
  )
}

export function PortfolioPage() {
  const { user, isAdmin, isVip, openAuthModal, openAdminModal, openVipModal, signOutUser } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [comicOpen, setComicOpen] = useState(false)
  const [readingSeriesId, setReadingSeriesId] = useState('one-piece')
  const [activeSection, setActiveSection] = useState('top')
  const heroRef = useRef<HTMLElement>(null)
  const aboutRef = useScrollReveal<HTMLElement>({ distance: 18, duration: 0.58, immediateRender: false })
  const projectsRef = useScrollReveal<HTMLElement>({ distance: 20, duration: 0.62, stagger: 0.1, immediateRender: false })
  const entertainmentRef = useScrollReveal<HTMLElement>({ distance: 20, duration: 0.62, stagger: 0.1, immediateRender: false })
  const experienceRef = useScrollReveal<HTMLElement>({ distance: 18, duration: 0.58, immediateRender: false })
  const skillsRef = useScrollReveal<HTMLElement>({ distance: 20, duration: 0.62, stagger: 0.1, immediateRender: false })
  const contactRef = useScrollReveal<HTMLElement>({ distance: 18, duration: 0.58, immediateRender: false })

  const closeMenu = () => setMenuOpen(false)

  useEffect(() => {
    const hero = heroRef.current
    if (!hero || isReducedMotion()) return
    const context = gsap.context(() => {
      gsap.fromTo('.portfolio-hero-reveal', { opacity: 0, y: 18 }, {
        opacity: 1,
        y: 0,
        duration: 0.68,
        stagger: 0.11,
        ease: 'power3.out',
        clearProps: 'transform',
      })
    }, hero)
    return () => context.revert()
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  useEffect(() => {
    const sections = navigation
      .map(({ href }) => document.querySelector<HTMLElement>(href))
      .filter((section): section is HTMLElement => Boolean(section))
    if (!('IntersectionObserver' in window) || sections.length === 0) return
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
      if (visible) setActiveSection(visible.target.id)
    }, { rootMargin: '-18% 0px -64% 0px', threshold: [0, 0.15, 0.4] })
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="portfolio-page min-h-screen bg-[#0b0d10] text-[#edf1f5]">
      <CosmicBackground />
      <a className="portfolio-skip-link" href="#main-content">Bỏ qua điều hướng</a>

      <header className="portfolio-header">
        <div className="portfolio-container portfolio-header-inner">
          <a className="portfolio-brand" href="#top" aria-label="Mai Anh Kiệt, về đầu trang">
            <span className="portfolio-brand-mark" aria-hidden="true">K</span>
            <span>MAI ANH KIỆT</span>
          </a>

          <nav className="portfolio-nav" aria-label="Điều hướng chính">
            {navigation.map((item) => <a key={item.href} href={item.href} className={activeSection === item.href.slice(1) ? 'is-active' : undefined} aria-current={activeSection === item.href.slice(1) ? 'location' : undefined}>{item.href === '#top' ? <Home size={14} aria-hidden="true" /> : null}{item.label}</a>)}
          </nav>

          <div className="portfolio-header-actions">
            {isAdmin && (
              <button className="portfolio-text-button" type="button" onClick={openAdminModal}>
                Quản trị
              </button>
            )}
            {user && !isVip && <button className="portfolio-text-button" type="button" onClick={openVipModal}>Nâng cấp VIP</button>}
            {!user && (
              <button className="portfolio-text-button" type="button" onClick={() => openAuthModal('signin')}>
                Đăng nhập
              </button>
            )}
            {user && <button className="portfolio-text-button" type="button" onClick={signOutUser}>Đăng xuất</button>}
            <button className="portfolio-chat-nav-button" type="button" onClick={openChatbot} aria-label="Mở Kiệt Bot"><MessageCircle size={17} aria-hidden="true" /><span>Kiệt Bot</span></button>
            <button className="portfolio-support-button" type="button" onClick={openProjectSupport}><Heart size={16} fill="currentColor" aria-hidden="true" /> Ủng hộ dự án</button>
            <a className="portfolio-contact-button" href="#contact">Kết nối <ArrowUpRight size={15} /></a>
          </div>

          <div className="portfolio-mobile-actions">
            <button className="portfolio-support-button" type="button" onClick={() => { closeMenu(); openProjectSupport() }} aria-label="Ủng hộ dự án">
              <Heart size={16} fill="currentColor" aria-hidden="true" /><span>Ủng hộ</span>
            </button>
            <button className="portfolio-chat-nav-button" type="button" onClick={openChatbot} aria-label="Mở Kiệt Bot"><MessageCircle size={18} aria-hidden="true" /></button>
            <button
              className="portfolio-menu-button"
              type="button"
              aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="portfolio-mobile-nav" aria-label="Điều hướng di động">
            {navigation.map((item) => (
              <a key={item.href} href={item.href} onClick={closeMenu} className={activeSection === item.href.slice(1) ? 'is-active' : undefined} aria-current={activeSection === item.href.slice(1) ? 'location' : undefined}>{item.href === '#top' ? <Home size={14} aria-hidden="true" /> : null}{item.label}</a>
            ))}
            {isAdmin && <button type="button" onClick={() => { closeMenu(); openAdminModal() }}>Quản trị</button>}
            {user && !isVip && <button type="button" onClick={() => { closeMenu(); openVipModal() }}>Nâng cấp VIP</button>}
            {!user && <button type="button" onClick={() => { closeMenu(); openAuthModal('signin') }}>Đăng nhập</button>}
            {user && <button type="button" onClick={() => { closeMenu(); signOutUser() }}>Đăng xuất</button>}
          </nav>
        )}
      </header>

      <main id="main-content">
        <section id="top" ref={heroRef} className="portfolio-hero portfolio-container">
          <div className="portfolio-hero-copy">
            <p className="portfolio-eyebrow portfolio-hero-reveal"><span className="portfolio-status-dot" /> SOFTWARE ENGINEERING STUDENT · FPT UNIVERSITY</p>
            <h1 className="portfolio-hero-reveal">Xin chào, tôi là<br /><span>Mai Anh Kiệt.</span></h1>
            <p className="portfolio-lead portfolio-hero-reveal">
              Tôi xây dựng sản phẩm web rõ ràng, hữu ích và dễ sử dụng — từ giao diện đến API và dữ liệu.
            </p>
            <div className="portfolio-hero-actions portfolio-hero-reveal">
              <a className="portfolio-primary-button" href="#projects">Xem dự án <ArrowDown size={16} /></a>
              <a className="portfolio-secondary-button" href="#entertainment"><Film size={15} /> Khu giải trí</a>
              <a className="portfolio-secondary-button" href={`mailto:${SITE_CONFIG.author.email}`}>Liên hệ với tôi</a>
            </div>
            <div className="portfolio-hero-links portfolio-hero-reveal" aria-label="Liên kết cá nhân">
              <a href={SITE_CONFIG.author.github} target="_blank" rel="noreferrer"><GithubIcon className="h-[17px] w-[17px]" /> GitHub</a>
              <a href={SITE_CONFIG.author.linkedin} target="_blank" rel="noreferrer"><LinkedinIcon className="h-[17px] w-[17px]" /> LinkedIn</a>
              <a href={`mailto:${SITE_CONFIG.author.email}`}><Mail size={17} /> Email</a>
            </div>
          </div>
          <aside className="portfolio-hero-profile-card portfolio-hero-reveal" aria-label="Thông tin học tập và định hướng">
            <span className="portfolio-profile-card-label"><span className="portfolio-status-dot" /> SOFTWARE ENGINEERING</span>
            <div className="portfolio-profile-card-row"><span className="portfolio-profile-card-icon">01</span><div><strong>FPT University</strong><small>2024 — 2027</small></div></div>
            <div className="portfolio-profile-card-row"><span className="portfolio-profile-card-icon">02</span><div><strong>Full-stack Development</strong><small>React · TypeScript · Node.js</small></div></div>
            <div className="portfolio-profile-card-foot"><span>KIETFOLIO</span><span>PERSONAL PROJECT</span></div>
          </aside>
          <a className="portfolio-scroll-cue" href="#projects"><span>Cuộn xuống</span><ArrowDown size={15} /></a>
        </section>

        <ContinueExperienceSection
          onContinueCinema={(movieId) => { requestCinemaResume(movieId); openPlatform('cinema') }}
          onContinueMusic={(trackId) => { requestMusicHistory(trackId); openPlatform('music') }}
          onContinueReading={(seriesId) => { setReadingSeriesId(seriesId); setComicOpen(true) }}
          onExploreCinema={() => openPlatform('cinema')}
          onExploreMusic={() => openPlatform('music')}
          onExploreReading={() => { setReadingSeriesId('one-piece'); setComicOpen(true) }}
        />

        <LimitedDropSection
          onOpenCinema={() => openPlatform('cinema')}
          onOpenMusic={(trackId) => { requestMusicHistory(trackId); openPlatform('music') }}
          onOpenReading={(seriesId) => { setReadingSeriesId(seriesId); setComicOpen(true) }}
        />

        <div className="portfolio-feature-grid">
        <section id="about" ref={aboutRef} className="portfolio-section portfolio-feature-about">
          <div className="portfolio-section-heading">
            <span className="portfolio-section-index">01</span>
            <h2>Giới thiệu về tôi</h2>
          </div>
          <div className="portfolio-about-grid">
            <div className="portfolio-about-copy">
              <p className="portfolio-about-lead">Niềm yêu thích máy tính và game khiến tôi tò mò về cách phần mềm được tạo nên. Sự tò mò ấy đưa tôi đến với IT và thôi thúc tôi chủ động học hỏi những điều mới.</p>
              <a className="portfolio-primary-button portfolio-about-cta" href="#experience">Xem kinh nghiệm <ArrowUpRight size={15} /></a>
            </div>
            <div className="portfolio-about-visual" aria-label="Minh họa không gian làm việc phát triển Kietfolio" role="img">
              <div className="portfolio-about-window"><span /><span /><span /><i>kietfolio.dev</i><b>K</b><small>Build with purpose.</small></div>
              <div className="portfolio-about-laptop-base" />
              <span className="portfolio-about-orbit orbit-a" /><span className="portfolio-about-orbit orbit-b" />
              <span className="portfolio-about-visual-caption">DESIGN · BUILD · SHIP</span>
            </div>
          </div>
          <div className="portfolio-about-quote" aria-hidden="true">Code today.<br />A better tomorrow.<span>Kiệt</span></div>
        </section>

        <section id="projects" ref={projectsRef} className="portfolio-section portfolio-feature-projects">
          <div className="portfolio-section-heading">
            <span className="portfolio-section-index">02</span>
            <div><h2>Dự án</h2><p className="portfolio-section-caption">Một sản phẩm đang được phát triển và vận hành.</p></div>
          </div>
          <article className="portfolio-project-card portfolio-interactive-card" data-reveal>
            <div className="portfolio-project-topline"><span>LEADER · DEVELOPER · DỰ ÁN CÁ NHÂN</span><span>PORTFOLIO + MEDIA</span></div>
            <div className="portfolio-project-banner" aria-label="Không gian làm việc phát triển Kietfolio" role="img"><span>KIETFOLIO / PERSONAL PROJECT</span><strong>Một portfolio.<br />Nhiều trải nghiệm.</strong><i>REACT · TYPESCRIPT · NODE.JS</i></div>
            <div className="portfolio-project-content">
              <div className="portfolio-project-summary">
                <h3>Kietfolio</h3>
                <p>Portfolio cá nhân tích hợp khám phá phim, nghe nhạc và đọc truyện trong cùng một nền tảng.</p>
                <ul className="portfolio-project-points">
                  <li>Phát triển website portfolio tích hợp khám phá phim, nghe nhạc và đọc truyện.</li>
                  <li>Xây dựng frontend React, TypeScript, Vite; tổ chức theo feature Cinema, Music, Authentication và Admin.</li>
                  <li>Phát triển API Node.js, Express, Prisma và PostgreSQL cho tài khoản, playlist nhạc và tiến độ đọc.</li>
                  <li>Triển khai ứng dụng trên Vercel.</li>
                </ul>
                <div className="portfolio-project-actions">
                  <a className="portfolio-primary-button" href="https://kietfolio-blond.vercel.app/" target="_blank" rel="noreferrer">Mở website <ArrowUpRight size={15} /></a>
                  <a className="portfolio-secondary-button" href="https://github.com/RonahDev/Kietfolio" target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={15} /></a>
                </div>
              </div>
              <aside className="portfolio-project-architecture" aria-label="Cấu trúc công nghệ của Kietfolio">
                <div className="portfolio-architecture-heading"><span>PROJECT SYSTEM</span><span>01 / 01</span></div>
                <div className="portfolio-architecture-layers" aria-hidden="true"><i /><i /><i /><i /></div>
                <dl>
                  <div><dt>Giao diện</dt><dd>React · TypeScript · Vite</dd></div>
                  <div><dt>API</dt><dd>Node.js · Express</dd></div>
                  <div><dt>Dữ liệu</dt><dd>Prisma · PostgreSQL</dd></div>
                </dl>
                <span className="portfolio-project-link-label">MÃ NGUỒN CÔNG KHAI TRÊN GITHUB</span>
              </aside>
            </div>
            <div className="portfolio-tags"><span>React</span><span>TypeScript</span><span>Node.js</span><span>PostgreSQL</span><span>Prisma</span><span>Vercel</span></div>
          </article>
        </section>
        </div>

        <section id="entertainment" ref={entertainmentRef} className="portfolio-section portfolio-container">
          <div className="portfolio-section-heading">
            <span className="portfolio-section-index">03</span>
            <div><h2>Khu vực giải trí</h2><p className="portfolio-section-caption">Các trải nghiệm được phát triển trong Kietfolio.</p></div>
          </div>
          <div className="portfolio-media-grid">
            <button className="portfolio-media-card portfolio-media-cinema" type="button" data-reveal onClick={() => openPlatform('cinema')}><span className="portfolio-media-card-top"><span>01 / CINEMA</span><Film size={19} /></span><strong>Rạp chiếu phim</strong><small>Khám phá nội dung điện ảnh <ArrowUpRight size={14} /></small><span className="portfolio-media-card-hint">VÀO KHU PHIM</span></button>
            <div className="portfolio-media-stack">
              <button className="portfolio-media-card portfolio-media-music" type="button" data-reveal onClick={() => openPlatform('music')}><span className="portfolio-media-card-top"><span>02 / MUSIC</span><Music2 size={19} /></span><strong>Music stage</strong><small>Nghe nhạc và quản lý playlist <ArrowUpRight size={14} /></small><span className="portfolio-media-card-hint">MỞ ÂM NHẠC</span></button>
              <button className="portfolio-media-card portfolio-media-reading" type="button" data-reveal onClick={() => setComicOpen(true)}><span className="portfolio-media-card-top"><span>03 / READING</span><BookOpen size={19} /></span><strong>Thư viện truyện</strong><small>Đọc truyện và lưu tiến độ <ArrowUpRight size={14} /></small><span className="portfolio-media-card-hint">MỞ THƯ VIỆN</span></button>
            </div>
          </div>
        </section>

        <section id="experience" ref={experienceRef} className="portfolio-section portfolio-container portfolio-detail-experience">
          <div className="portfolio-section-heading"><span className="portfolio-section-index">04</span><h2>Kinh nghiệm</h2></div>
          <div className="portfolio-experience-layout">
            <article className="portfolio-experience-row" data-reveal>
              <div className="portfolio-experience-date"><span className="portfolio-timeline-dot" />2025 — Hiện tại</div>
              <div className="portfolio-experience-copy"><span className="portfolio-experience-kicker">VẬN HÀNH · LOGISTICS</span><h3>Senior Analyst, Hub <span>· SPX Express</span></h3><p>Hub Thủ Dầu Một · Bình Dương</p>
                <ul>
                  <li>Thực hiện phân loại và quét mã kiện hàng trong hoạt động kho hằng ngày.</li>
                  <li>Quản lý, điều phối 30–50 rider cùng một thời điểm.</li>
                  <li>Phối hợp với các thành viên trong nhóm để đáp ứng thời hạn giao hàng.</li>
                  <li>Nhiều lần đảm nhận vai trò trưởng ca, điều phối công việc và hỗ trợ các thành viên trong nhóm.</li>
                  <li>Phán đoán, xử lý tình huống khi lượng hàng tăng cao vào các đợt sale đôi, lễ và Tết.</li>
                  <li>Chịu được áp lực, thích nghi với môi trường làm việc khắc nghiệt và cường độ cao.</li>
                </ul>
              </div>
            </article>
            <figure className="portfolio-experience-visual" data-reveal><img src="/images/portfolio/experience-campus-spx.webp" alt="Minh họa FPT University và SPX Express dưới bầu trời sao" loading="lazy" decoding="async" /><figcaption><span>FPT UNIVERSITY</span><span>SPX EXPRESS</span></figcaption></figure>
          </div>
        </section>

        <section id="skills" ref={skillsRef} className="portfolio-section portfolio-container portfolio-detail-skills">
          <div className="portfolio-section-heading"><span className="portfolio-section-index">05</span><div><h2>Kỹ năng & công cụ</h2><p className="portfolio-section-caption">Những công nghệ đang có trong hồ sơ kỹ năng của dự án.</p></div></div>
          <div className="portfolio-skills-grid">
            {skillCategories.map((group) => <article key={group.id} data-reveal><div className="portfolio-skill-heading"><span className="portfolio-skill-orbit"><TechIcon name={group.skills[0]?.name ?? group.title.vi} className="h-6 w-6" /></span><div><h3>{group.title.vi}</h3><p>{group.subtitle.vi}</p></div></div><div className="portfolio-skill-list">{group.skills.map((skill) => <span className="portfolio-skill-item" key={`${group.id}-${skill.name}`}><TechIcon name={skill.name} className="h-5 w-5" /><span>{skill.name}</span>{skill.badge && <small>{skill.badge}</small>}</span>)}</div></article>)}
          </div>
        </section>

        <section id="contact" ref={contactRef} className="portfolio-section portfolio-container portfolio-contact-section">
          <div className="portfolio-section-heading"><span className="portfolio-section-index">06</span><h2>Liên hệ</h2></div>
          <div className="portfolio-contact-grid">
            <div className="portfolio-contact-intro"><div className="portfolio-contact-art"><img src="/images/portfolio/contact-landscape.webp" alt="Cảnh quan fantasy dưới bầu trời sao" loading="lazy" decoding="async" /><span>LET'S BUILD SOMETHING USEFUL</span></div><h3>Cùng trao đổi nhé.</h3><p>Nếu anh/chị muốn trao đổi về dự án hoặc cơ hội phù hợp, có thể liên hệ qua email.</p><a className="portfolio-email-link" href={`mailto:${SITE_CONFIG.author.email}`}>{SITE_CONFIG.author.email} <ArrowUpRight size={16} /></a><div className="portfolio-contact-socials"><a href={SITE_CONFIG.author.github} target="_blank" rel="noreferrer" aria-label="GitHub"><GithubIcon className="h-[18px] w-[18px]" /></a><a href={SITE_CONFIG.author.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn"><LinkedinIcon className="h-[18px] w-[18px]" /></a><a href={`mailto:${SITE_CONFIG.author.email}`} aria-label="Email"><Mail size={18} /></a></div></div>
            <PortfolioContactForm />
          </div>
        </section>
      </main>

      <footer className="portfolio-footer portfolio-container">
        <a className="portfolio-brand" href="#top"><span className="portfolio-brand-mark">K</span><span>MAI ANH KIỆT</span></a>
        <p>© {currentYear} Mai Anh Kiệt</p>
        <a href="#top">Về đầu trang ↑</a>
      </footer>
      {comicOpen && (
        <Suspense fallback={<div className="fixed inset-0 z-50 grid place-items-center bg-black/70" role="status">Đang mở truyện…</div>}>
          <ComicReadingModal isOpen initialSeriesId={readingSeriesId} onClose={() => setComicOpen(false)} />
        </Suspense>
      )}
    </div>
  )
}

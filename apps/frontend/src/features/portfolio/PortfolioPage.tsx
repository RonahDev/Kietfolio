import { ArrowDown, ArrowUpRight, BookOpen, Check, Copy, Film, Home, Mail, Menu, Music2, Send, X } from 'lucide-react'
import gsap from 'gsap'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useAuth, useScrollReveal } from '@/hooks'
import { SITE_CONFIG } from '@/config/site'
import { GithubIcon, LinkedinIcon } from '@/components/ui'
import { useContactForm } from '@/features/contact/hooks/useContactForm'
import { isReducedMotion } from '@/animations'
import { CosmicBackground } from './CosmicBackground'
import { PortfolioIntro } from './PortfolioIntro'
import { shouldPlayPortfolioIntro } from './portfolioIntroState'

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

const skills = [
  { title: 'Frontend', items: ['React', 'TypeScript', 'JavaScript', 'Tailwind CSS'] },
  { title: 'Backend', items: ['Node.js', 'Express', 'REST API', 'Prisma'] },
  { title: 'Database & tools', items: ['PostgreSQL', 'Git', 'Docker', 'Vercel'] },
]

function openPlatform(view: 'cinema' | 'music') {
  window.location.hash = `#${view}`
  window.dispatchEvent(new CustomEvent('kietfolio:navigate-view', { detail: { view } }))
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
  const [activeSection, setActiveSection] = useState('top')
  const [introComplete, setIntroComplete] = useState(() => !shouldPlayPortfolioIntro())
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
    if (!hero || !introComplete || isReducedMotion()) return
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
  }, [introComplete])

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
    <div className={`portfolio-page min-h-screen bg-[#0b0d10] text-[#edf1f5]${introComplete ? ' portfolio-intro-done' : ' portfolio-intro-running'}`}>
      <CosmicBackground />
      <a className="portfolio-skip-link" href="#main-content">Bỏ qua điều hướng</a>
      {!introComplete && <PortfolioIntro onComplete={() => setIntroComplete(true)} />}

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
            <a className="portfolio-contact-button" href="#contact">Kết nối <ArrowUpRight size={15} /></a>
          </div>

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

        <div className="portfolio-feature-grid">
        <section id="about" ref={aboutRef} className="portfolio-section portfolio-feature-about">
          <div className="portfolio-section-heading">
            <span className="portfolio-section-index">01</span>
            <h2>Giới thiệu về tôi</h2>
          </div>
          <div className="portfolio-about-grid">
            <div className="portfolio-about-copy">
              <p className="portfolio-about-lead">Tôi là Mai Anh Kiệt, sinh viên Kỹ thuật phần mềm tại FPT University.</p>
              <div className="portfolio-about-detail">
                <p>Đam mê công nghệ, thích khám phá và luôn học hỏi để tạo ra những sản phẩm có giá trị.</p>
                <p>Kietfolio là dự án full-stack cá nhân kết hợp portfolio với các khu vực phim, nhạc và truyện. Qua dự án, tôi thực hành tổ chức frontend theo feature, xây dựng API và lưu dữ liệu quan hệ.</p>
              </div>
              <div className="portfolio-about-facts"><span>FPT University · 2024–2027</span><span>SPX Express · 2025–nay</span><span>Full-stack Developer</span></div>
              <a className="portfolio-primary-button portfolio-about-cta" href="#experience">Tìm hiểu thêm <ArrowUpRight size={15} /></a>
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
            <h2>Dự án nổi bật</h2>
          </div>
          <article className="portfolio-project-card portfolio-interactive-card" data-reveal>
            <div className="portfolio-project-topline"><span>DỰ ÁN CÁ NHÂN</span><span>FULL-STACK WEB</span></div>
            <div className="portfolio-project-banner" aria-hidden="true"><span>KIETFOLIO / 01</span><strong>A personal portfolio<br />with a media universe.</strong><i>SCROLL TO EXPLORE ↓</i></div>
            <div className="portfolio-project-content">
              <div className="portfolio-project-summary">
                <h3>Kietfolio</h3>
                <p>Portfolio cá nhân tích hợp khám phá phim, nghe nhạc và đọc truyện trong cùng một nền tảng.</p>
                <ul className="portfolio-project-points">
                  <li>Frontend React, TypeScript và Vite, tổ chức theo feature.</li>
                  <li>API Node.js và Express; Prisma kết nối PostgreSQL.</li>
                  <li>Có luồng tài khoản, playlist nhạc và lưu tiến độ đọc.</li>
                </ul>
              </div>
              <aside className="portfolio-project-architecture" aria-label="Cấu trúc công nghệ của Kietfolio">
                <div className="portfolio-architecture-heading"><span>PROJECT SYSTEM</span><span>01 / 01</span></div>
                <div className="portfolio-architecture-layers" aria-hidden="true"><i /><i /><i /><i /></div>
                <dl>
                  <div><dt>Giao diện</dt><dd>React · TypeScript · Vite</dd></div>
                  <div><dt>API</dt><dd>Node.js · Express</dd></div>
                  <div><dt>Dữ liệu</dt><dd>Prisma · PostgreSQL</dd></div>
                </dl>
                <a className="portfolio-project-link" href="https://github.com/RonahDev/Kietfolio" target="_blank" rel="noreferrer">
                  Xem mã nguồn <ArrowUpRight size={17} />
                </a>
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
            <button className="portfolio-media-card portfolio-media-cinema" type="button" data-reveal onClick={() => openPlatform('cinema')}><div className="portfolio-media-card-top"><span>01 / CINEMA</span><Film size={19} /></div><strong>Khám phá phim</strong><small>Mở khu vực phim <ArrowUpRight size={14} /></small></button>
            <button className="portfolio-media-card portfolio-media-music" type="button" data-reveal onClick={() => openPlatform('music')}><div className="portfolio-media-card-top"><span>02 / MUSIC</span><Music2 size={19} /></div><strong>Nghe nhạc</strong><small>Mở khu vực âm nhạc <ArrowUpRight size={14} /></small></button>
            <button className="portfolio-media-card portfolio-media-reading" type="button" data-reveal onClick={() => setComicOpen(true)}><div className="portfolio-media-card-top"><span>03 / READING</span><BookOpen size={19} /></div><strong>Đọc truyện</strong><small>Mở thư viện truyện <ArrowUpRight size={14} /></small></button>
          </div>
        </section>

        <div className="portfolio-detail-grid">
        <section id="experience" ref={experienceRef} className="portfolio-section portfolio-detail-experience">
          <div className="portfolio-section-heading"><span className="portfolio-section-index">04</span><h2>Kinh nghiệm</h2></div>
          <article className="portfolio-experience-row" data-reveal>
            <div className="portfolio-experience-date">2025 — Hiện tại</div>
            <div><h3>Điều phối kho <span>· SPX Express</span></h3><p>Thu Dau Mot Hub · Bình Dương</p>
              <ul><li>Phân loại và quét mã kiện hàng trong hoạt động kho hằng ngày.</li><li>Điều phối 30–50 nhân sự theo từng thời điểm và phối hợp để đáp ứng tiến độ giao hàng.</li><li>Hỗ trợ trưởng ca xử lý công việc phát sinh trong các đợt sản lượng tăng cao.</li></ul>
            </div>
          </article>
        </section>

        <section id="skills" ref={skillsRef} className="portfolio-section portfolio-detail-skills">
          <div className="portfolio-section-heading"><span className="portfolio-section-index">05</span><h2>Kỹ năng</h2></div>
          <div className="portfolio-skills-grid">
            {skills.map((group) => <article key={group.title} data-reveal><h3>{group.title}</h3><div className="portfolio-tags">{group.items.map((item) => <span key={item}>{item}</span>)}</div></article>)}
          </div>
        </section>
        </div>

        <section id="contact" ref={contactRef} className="portfolio-section portfolio-container portfolio-contact-section">
          <div className="portfolio-section-heading"><span className="portfolio-section-index">06</span><h2>Liên hệ</h2></div>
          <div className="portfolio-contact-grid">
            <div><h3>Cùng trao đổi nhé.</h3><p>Nếu anh/chị muốn trao đổi về dự án hoặc cơ hội phù hợp, có thể liên hệ qua email.</p><a className="portfolio-email-link" href={`mailto:${SITE_CONFIG.author.email}`}>{SITE_CONFIG.author.email} <ArrowUpRight size={16} /></a></div>
            <PortfolioContactForm />
          </div>
        </section>
      </main>

      <footer className="portfolio-footer portfolio-container">
        <a className="portfolio-brand" href="#top"><span className="portfolio-brand-mark">K</span><span>MAI ANH KIỆT</span></a>
        <p>© {currentYear} Mai Anh Kiệt</p>
        <button className="portfolio-footer-action" type="button" onClick={() => window.dispatchEvent(new CustomEvent('kietfolio:open-donate-modal', { detail: { type: 'coffee' } }))}>Ủng hộ dự án</button>
        <a href="#top">Về đầu trang ↑</a>
      </footer>
      {comicOpen && (
        <Suspense fallback={<div className="fixed inset-0 z-50 grid place-items-center bg-black/70" role="status">Đang mở truyện…</div>}>
          <ComicReadingModal isOpen onClose={() => setComicOpen(false)} />
        </Suspense>
      )}
    </div>
  )
}

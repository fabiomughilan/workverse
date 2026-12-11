import '@fontsource-variable/geist'
import React, { useEffect, useRef, useState } from 'react'
import styled, { createGlobalStyle, css, keyframes } from 'styled-components'
import VideocamOutlined from '@mui/icons-material/VideocamOutlined'
import MeetingRoomOutlined from '@mui/icons-material/MeetingRoomOutlined'
import ScreenShareOutlined from '@mui/icons-material/ScreenShareOutlined'
import SmartphoneOutlined from '@mui/icons-material/SmartphoneOutlined'
import GitHub from '@mui/icons-material/GitHub'
import ArrowForward from '@mui/icons-material/ArrowForward'

const GITHUB_URL = 'https://github.com/fabiomughilan/Workverse'

// Loop played behind the hero. Add the file under client/public/media and set its path here.
// Empty until the file exists, so the page makes no request for a missing video.
const BACKGROUND_VIDEO: string | null = null

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

const riseKf = keyframes`
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: none; }
`

const shinyKf = keyframes`
  from { background-position: -200% center; }
  to { background-position: 200% center; }
`

const GlobalStyle = createGlobalStyle`
  body.landing { background: #0c0c0c; }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      transition: none !important;
      animation: none !important;
      scroll-behavior: auto !important;
    }
  }
`

const Page = styled.div`
  position: relative;
  min-height: 100vh;
  overflow-x: hidden;
  background: #0c0c0c;
  color: #ffffff;
  font-family: 'Geist Variable', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
  font-size: 16px;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;

  ::selection {
    background: rgba(37, 99, 235, 0.3);
  }

  a:focus-visible,
  button:focus-visible {
    outline: 2px solid #ffffff;
    outline-offset: 3px;
    border-radius: 6px;
  }
`

const SkipLink = styled.a`
  position: absolute;
  left: 16px;
  top: -60px;
  z-index: 10;
  background: #ffffff;
  color: #000000;
  padding: 10px 16px;
  border-radius: 999px;
  text-decoration: none;
  font-weight: 500;

  &:focus {
    top: 16px;
  }
`

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background: radial-gradient(900px circle at 50% 0%, rgba(37, 99, 235, 0.18), transparent 70%), #0c0c0c;

  video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.35;
  }
`

const Container = styled.div`
  position: relative;
  z-index: 1;
  max-width: 1152px;
  margin: 0 auto;
  padding: 0 24px;
`

const Header = styled.header`
  position: relative;
  z-index: 2;
`

const Nav = styled.nav`
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 72px;
  gap: 16px;
`

const Brand = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: #ffffff;
  text-decoration: none;
  font-weight: 600;
  font-size: 1rem;

  img {
    border-radius: 8px;
  }
`

const NavLinks = styled.div`
  display: none;
  gap: 32px;

  @media (min-width: 900px) {
    display: flex;
  }
`

const NavLink = styled.a`
  color: rgba(255, 255, 255, 0.7);
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: none;
  transition: color 0.2s;

  &:hover {
    color: #ffffff;
  }
`

const MenuBar = styled.div`
  position: relative;
  z-index: 2;
  height: 40px;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(12px);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 0.75rem;
`

const MenuRow = styled.div`
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
`

const MenuLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 18px;
  min-width: 0;
  overflow: hidden;

  strong {
    font-weight: 600;
  }

  img {
    flex-shrink: 0;
  }
`

const MenuItem = styled.span<{ $hide?: 'sm' | 'md' }>`
  color: rgba(255, 255, 255, 0.7);
  white-space: nowrap;

  ${(p) =>
    p.$hide === 'sm' &&
    css`
      display: none;
      @media (min-width: 640px) {
        display: inline;
      }
    `}

  ${(p) =>
    p.$hide === 'md' &&
    css`
      display: none;
      @media (min-width: 768px) {
        display: inline;
      }
    `}
`

const MenuClock = styled.span`
  color: rgba(255, 255, 255, 0.6);
  white-space: nowrap;
`

const Rise = styled.div<{ $delay?: number }>`
  animation: ${riseKf} 0.8s ${EASE} both;
  animation-delay: ${(p) => p.$delay ?? 0}s;
`

const PillLink = styled.a<{ $variant?: 'light' | 'ghost' }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 999px;
  padding: 12px 20px;
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
  transition: background 0.2s, transform 0.15s;

  svg {
    transition: transform 0.2s;
  }

  &:hover svg {
    transform: translateX(2px);
  }

  &:active {
    transform: scale(0.98);
  }

  ${(p) =>
    p.$variant === 'ghost'
      ? css`
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.15);

          &:hover {
            background: rgba(255, 255, 255, 0.05);
          }
        `
      : css`
          background: #ffffff;
          color: #000000;

          &:hover {
            background: rgba(255, 255, 255, 0.9);
          }
        `}
`

const TextLink = styled.a`
  color: rgba(255, 255, 255, 0.6);
  font-size: 0.875rem;
  text-decoration: none;
  transition: color 0.2s;

  &:hover {
    color: #ffffff;
  }
`

const Hero = styled.section`
  position: relative;
  z-index: 1;
  padding: 64px 0 80px;
  text-align: center;

  @media (min-width: 768px) {
    padding: 104px 0 96px;
  }
`

const HeroColumn = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
`

const HeroBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 999px;
  color: rgba(255, 255, 255, 0.7);
  font-size: 0.8125rem;
`

const Dot = styled.span`
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #2563eb;
  flex-shrink: 0;
`

const H1 = styled.h1`
  margin: 24px 0 0;
  font-size: clamp(2.5rem, 7vw, 4.5rem);
  font-weight: 600;
  letter-spacing: -0.035em;
  line-height: 0.95;
`

const Shiny = styled.span`
  display: inline-block;
  background-image: linear-gradient(
    to right,
    #93c5fd 0%,
    #a4f4fd 25%,
    #ffffff 50%,
    #00d2ff 75%,
    #93c5fd 100%
  );
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  animation: ${shinyKf} 6s linear infinite;
`

const Lead = styled.p`
  margin: 28px 0 0;
  max-width: 30rem;
  color: rgba(255, 255, 255, 0.6);
  font-size: 1rem;
  line-height: 1.5;
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-top: 32px;
`

const TiltFrame = styled.figure`
  --rx: 0deg;
  --ry: 0deg;
  position: relative;
  width: min(100%, 980px);
  margin: 64px auto 0;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: #0e1014;
  box-shadow: 0 40px 120px -40px rgba(37, 99, 235, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.1);
  transform: perspective(1400px) rotateX(var(--rx)) rotateY(var(--ry));
  transition: transform 0.4s ${EASE};
  will-change: transform;

  img {
    display: block;
    width: 100%;
    height: auto;
    /* Crops the webcam tooltip that the capture includes at the top-left. */
    transform: scale(1.15);
    transform-origin: 100% 100%;
  }
`

const WindowChrome = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  background: rgba(255, 255, 255, 0.03);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.5);
  font-size: 0.75rem;
`

const TrafficDot = styled.span<{ $color: string }>`
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: ${(p) => p.$color};
`

const ChromeTitle = styled.span`
  flex: 1;
  text-align: center;
  margin-right: 46px;
`

const Section = styled.section`
  position: relative;
  z-index: 1;
  padding: 96px 0;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  scroll-margin-top: 24px;
`

const SectionLabel = styled.p`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: rgba(255, 255, 255, 0.5);
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.12em;
`

const Tag = styled.span`
  padding: 2px 8px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  color: rgba(255, 255, 255, 0.5);
  font-size: 0.6875rem;
  letter-spacing: 0;
  text-transform: none;
`

const H2 = styled.h2`
  margin: 20px 0 0;
  font-size: clamp(2rem, 4.5vw, 3rem);
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.05;
`

const Muted = styled.p`
  margin: 24px 0 0;
  max-width: 30rem;
  color: rgba(255, 255, 255, 0.6);
`

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 28px;
`

const Chip = styled.span`
  padding: 6px 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.03);
  color: rgba(255, 255, 255, 0.7);
  font-size: 0.75rem;
`

const TwoColumn = styled.div`
  display: grid;
  gap: 40px;
  align-items: start;

  @media (min-width: 900px) {
    grid-template-columns: 1fr 1fr;
    gap: 64px;
  }
`

// Liquid-glass panel: faint fill, blur, and a bright top and bottom edge.
const Glass = styled.div`
  position: relative;
  overflow: hidden;
  border-radius: 16px;
  padding: 20px;
  background: rgba(255, 255, 255, 0.02);
  backdrop-filter: blur(4px);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.1);

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    padding: 1.4px;
    background: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.45) 0%,
      rgba(255, 255, 255, 0.15) 20%,
      rgba(255, 255, 255, 0) 40%,
      rgba(255, 255, 255, 0) 60%,
      rgba(255, 255, 255, 0.15) 80%,
      rgba(255, 255, 255, 0.45) 100%
    );
    -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    pointer-events: none;
  }
`

const LiftGlass = styled(Glass)`
  transition: transform 0.4s ${EASE}, background 0.3s;

  &:hover {
    transform: translateY(-4px);
    background: rgba(255, 255, 255, 0.04);
  }
`

const FeatureList = styled.ul`
  margin: 0;
  padding: 0;
`

const FeatureItem = styled.li`
  display: flex;
  gap: 14px;
  padding: 14px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.02);

  & + & {
    margin-top: 8px;
  }

  h3 {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 600;
  }

  p {
    margin: 4px 0 0;
    color: rgba(255, 255, 255, 0.6);
    font-size: 0.875rem;
    line-height: 1.5;
  }
`

const IconBox = styled.span`
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(37, 99, 235, 0.15);
  color: #a4f4fd;

  svg {
    font-size: 20px;
  }
`

const StatGrid = styled.div`
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 40px;

  @media (min-width: 768px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
`

const StatValue = styled.div`
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: -0.02em;
`

const StatLabel = styled.div`
  margin-top: 4px;
  color: rgba(255, 255, 255, 0.55);
  font-size: 0.8125rem;
  line-height: 1.4;
`

const CardGrid = styled.div`
  display: grid;
  gap: 12px;
  margin-top: 40px;

  @media (min-width: 768px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`

const StepNumber = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: rgba(255, 255, 255, 0.7);
  font-size: 0.8125rem;
  font-weight: 500;
`

const CardTitle = styled.h3`
  margin: 20px 0 0;
  font-size: 1.125rem;
  font-weight: 600;
  letter-spacing: -0.01em;
`

const CardText = styled.p`
  margin: 8px 0 0;
  color: rgba(255, 255, 255, 0.6);
  font-size: 0.9375rem;
  line-height: 1.6;
`

const PlanGrid = styled.div`
  display: grid;
  gap: 16px;
  margin-top: 40px;

  @media (min-width: 768px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`

const PlanActions = styled.div`
  margin-top: 28px;
`

const FinalCard = styled(Glass)`
  padding: 64px 32px;
  text-align: center;
  border-radius: 24px;

  @media (min-width: 768px) {
    padding: 96px 48px;
  }
`

const Glow = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(600px circle at 50% 0%, rgba(255, 255, 255, 0.15), transparent 70%);
  opacity: 0.3;
`

const FinalTitle = styled(H2)`
  margin-top: 0;
  position: relative;
`

const FinalActions = styled(Actions)`
  position: relative;
`

const Footer = styled.footer`
  position: relative;
  z-index: 1;
  padding: 32px 0;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.5);
  font-size: 0.875rem;
`

const FooterRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
`

const FooterLinks = styled.nav`
  display: flex;
  gap: 24px;

  a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: rgba(255, 255, 255, 0.7);
    text-decoration: none;
  }

  a:hover {
    color: #ffffff;
  }
`

const features = [
  {
    icon: <VideocamOutlined />,
    title: 'Talk when you walk up.',
    text: 'Video connects when you stand near someone and ends when you move apart. No scheduling and no waiting room.',
  },
  {
    icon: <MeetingRoomOutlined />,
    title: 'Your status follows your room.',
    text: 'Step into a meeting room and your team sees you are in a meeting. Set Busy or Do not disturb when you need focus.',
  },
  {
    icon: <ScreenShareOutlined />,
    title: 'Share screens and sketch.',
    text: 'Sit at a computer to share your screen with people nearby. Open a shared whiteboard and chat with the people in the room.',
  },
  {
    icon: <SmartphoneOutlined />,
    title: 'Phone and tablet.',
    text: 'A touch joystick appears on touch screens, so you can walk around and join calls from your phone.',
  },
]

const facts = [
  { value: 'MIT', label: 'Licence' },
  { value: 'Docker', label: 'Run the server yourself' },
  { value: 'No install', label: 'Open the office in your browser' },
  { value: 'Phone', label: 'Touch joystick included' },
]

const steps = [
  {
    title: 'Pick a room',
    text: 'Join the public lobby, or create your own room with an optional password. Share an invite link so colleagues can join.',
  },
  {
    title: 'Set up your character',
    text: 'Choose your name, job title and avatar, then check your camera and microphone.',
  },
  {
    title: 'Walk around',
    text: 'Move with the arrow keys or WASD, or use the touch joystick on a phone, and start talking to people nearby.',
  },
]

const MENU_ITEMS = ['File', 'Edit', 'View', 'Go', 'Window', 'Help']

function Landing() {
  const frameRef = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // The product screenshot tilts toward the pointer, up to about 4.5 degrees each way.
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const frame = frameRef.current
    if (!frame || reducedMotion()) return
    const x = e.clientX / window.innerWidth - 0.5
    const y = e.clientY / window.innerHeight - 0.5
    frame.style.setProperty('--ry', `${(x * 9).toFixed(2)}deg`)
    frame.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`)
  }

  const onPointerLeave = () => {
    frameRef.current?.style.setProperty('--rx', '0deg')
    frameRef.current?.style.setProperty('--ry', '0deg')
  }

  const clock = now.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

  return (
    <Page>
      <GlobalStyle />
      <SkipLink href="#main">Skip to content</SkipLink>

      <Backdrop aria-hidden="true">
        {BACKGROUND_VIDEO && <video autoPlay loop muted playsInline src={BACKGROUND_VIDEO} />}
      </Backdrop>

      <Header>
        <Container>
          <Nav aria-label="Main">
            <Brand href="/">
              <img src="/logo-mark.svg" alt="" width={32} height={32} />
              Workverse
            </Brand>
            <NavLinks>
              <NavLink href="#features">Features</NavLink>
              <NavLink href="#how-it-works">How it works</NavLink>
              <NavLink href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                GitHub
              </NavLink>
            </NavLinks>
            <PillLink href="/play" $variant="light">
              Enter the office
            </PillLink>
          </Nav>
        </Container>
      </Header>

      <MenuBar aria-hidden="true">
        <Container>
          <MenuRow>
            <MenuLeft>
              <img src="/logo-mark.svg" alt="" width={14} height={14} />
              <strong>Workverse</strong>
              {MENU_ITEMS.map((item, i) => (
                <MenuItem key={item} $hide={i > 3 ? 'md' : i > 2 ? 'sm' : undefined}>
                  {item}
                </MenuItem>
              ))}
            </MenuLeft>
            <MenuClock>{clock}</MenuClock>
          </MenuRow>
        </Container>
      </MenuBar>

      <main id="main">
        <Hero onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
          <Container>
            <HeroColumn>
              <Rise $delay={0.1}>
                <HeroBadge>
                  <Dot />
                  Open-source virtual office
                </HeroBadge>
              </Rise>
              <Rise $delay={0.2}>
                <H1>
                  Your team&apos;s
                  <br />
                  <Shiny>office, online.</Shiny>
                </H1>
              </Rise>
              <Rise $delay={0.35}>
                <Lead>
                  Workverse is a virtual office for distributed teams. Walk to a colleague to start a video call, step
                  into a meeting room to show you are busy, and share your screen from any desk.
                </Lead>
              </Rise>
              <Rise $delay={0.5}>
                <Actions>
                  <PillLink href="/play" $variant="light">
                    Enter the office
                    <ArrowForward fontSize="small" />
                  </PillLink>
                  <TextLink href="#how-it-works">See how it works</TextLink>
                </Actions>
              </Rise>
            </HeroColumn>

            <Rise $delay={0.6}>
              <TiltFrame ref={frameRef}>
                <WindowChrome>
                  <TrafficDot $color="#ff5f57" />
                  <TrafficDot $color="#febc2e" />
                  <TrafficDot $color="#28c840" />
                  <ChromeTitle>Workverse — Office</ChromeTitle>
                </WindowChrome>
                <img
                  src="/shots/office.png"
                  alt="The Workverse office: people standing in a room, with the video dock along the bottom"
                  loading="eager"
                />
              </TiltFrame>
            </Rise>
          </Container>
        </Hero>

        <Section id="features" aria-labelledby="features-title">
          <Container>
            <TwoColumn>
              <div>
                <SectionLabel>
                  <Dot />
                  Presence <Tag>Open source</Tag>
                </SectionLabel>
                <H2 id="features-title">Presence, focus and shared tools.</H2>
                <Muted>
                  Workverse keeps your team in one room you can walk around. See who is around, step into a call, and
                  share what you are working on without a meeting invite.
                </Muted>
                <Chips>
                  {['Walk to talk', 'Channels and DMs', 'Meeting rooms', 'Screen share', 'Open source'].map((c) => (
                    <Chip key={c}>{c}</Chip>
                  ))}
                </Chips>
              </div>
              <Glass>
                <FeatureList>
                  {features.map((f) => (
                    <FeatureItem key={f.title}>
                      <IconBox aria-hidden="true">{f.icon}</IconBox>
                      <div>
                        <h3>{f.title}</h3>
                        <p>{f.text}</p>
                      </div>
                    </FeatureItem>
                  ))}
                </FeatureList>
              </Glass>
            </TwoColumn>
          </Container>
        </Section>

        <Section aria-labelledby="facts-title">
          <Container>
            <SectionLabel>
              <Dot />
              Built in the open
            </SectionLabel>
            <H2 id="facts-title">Read it, run it, change it.</H2>
            <StatGrid>
              {facts.map((s) => (
                <Glass key={s.label}>
                  <StatValue>{s.value}</StatValue>
                  <StatLabel>{s.label}</StatLabel>
                </Glass>
              ))}
            </StatGrid>
          </Container>
        </Section>

        <Section id="how-it-works" aria-labelledby="how-title">
          <Container>
            <SectionLabel>
              <Dot />
              How it works
            </SectionLabel>
            <H2 id="how-title">Get started in three steps.</H2>
            <Muted>No install. Open the office in your browser.</Muted>
            <CardGrid>
              {steps.map((step, index) => (
                <LiftGlass key={step.title}>
                  <StepNumber aria-hidden="true">{index + 1}</StepNumber>
                  <CardTitle>{step.title}</CardTitle>
                  <CardText>{step.text}</CardText>
                </LiftGlass>
              ))}
            </CardGrid>
          </Container>
        </Section>

        <Section aria-labelledby="plans-title">
          <Container>
            <SectionLabel>
              <Dot />
              Run it
            </SectionLabel>
            <H2 id="plans-title">Use it hosted, or run it yourself.</H2>
            <PlanGrid>
              <LiftGlass>
                <CardTitle>Hosted in your browser</CardTitle>
                <CardText>Open the office from any browser. No install and no server to run.</CardText>
                <PlanActions>
                  <PillLink href="/play" $variant="ghost">
                    Enter the office
                    <ArrowForward fontSize="small" />
                  </PillLink>
                </PlanActions>
              </LiftGlass>
              <LiftGlass>
                <CardTitle>Self-host under MIT</CardTitle>
                <CardText>Read the code, run the server with Docker, or contribute on GitHub.</CardText>
                <PlanActions>
                  <PillLink href={GITHUB_URL} target="_blank" rel="noopener noreferrer" $variant="ghost">
                    <GitHub fontSize="small" />
                    View on GitHub
                  </PillLink>
                </PlanActions>
              </LiftGlass>
            </PlanGrid>
          </Container>
        </Section>

        <Section aria-labelledby="final-title">
          <Container>
            <FinalCard>
              <Glow aria-hidden="true" />
              <FinalTitle id="final-title">
                Step into the office.
                <br />
                Walk over and say hi.
              </FinalTitle>
              <Muted style={{ margin: '24px auto 0', position: 'relative' }}>
                Create a team in a minute, invite people with a code, and start working side by side.
              </Muted>
              <FinalActions style={{ marginTop: 32 }}>
                <PillLink href="/play" $variant="light">
                  Enter the office
                  <ArrowForward fontSize="small" />
                </PillLink>
                <PillLink href={GITHUB_URL} target="_blank" rel="noopener noreferrer" $variant="ghost">
                  <GitHub fontSize="small" />
                  View on GitHub
                </PillLink>
              </FinalActions>
            </FinalCard>
          </Container>
        </Section>
      </main>

      <Footer>
        <Container>
          <FooterRow>
            <span>Workverse, released under the MIT License.</span>
            <FooterLinks aria-label="Footer">
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                <GitHub fontSize="small" />
                GitHub
              </a>
              <a href="/play">Open the game</a>
            </FooterLinks>
          </FooterRow>
        </Container>
      </Footer>
    </Page>
  )
}

export default Landing

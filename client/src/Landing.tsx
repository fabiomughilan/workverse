import React from 'react'
import styled, { createGlobalStyle } from 'styled-components'
import VideocamOutlined from '@mui/icons-material/VideocamOutlined'
import MeetingRoomOutlined from '@mui/icons-material/MeetingRoomOutlined'
import ScreenShareOutlined from '@mui/icons-material/ScreenShareOutlined'
import DrawOutlined from '@mui/icons-material/DrawOutlined'
import KeyboardOutlined from '@mui/icons-material/KeyboardOutlined'
import SmartphoneOutlined from '@mui/icons-material/SmartphoneOutlined'
import GitHub from '@mui/icons-material/GitHub'
import LocalCafeOutlined from '@mui/icons-material/LocalCafeOutlined'
import ArrowForward from '@mui/icons-material/ArrowForward'

const GITHUB_URL = 'https://github.com/fabiomughilan/Workverse'
const COFFEE_URL = 'https://www.buymeacoffee.com/Workverse'

const GlobalStyle = createGlobalStyle`
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      transition: none !important;
      animation: none !important;
      scroll-behavior: auto !important;
    }
  }
`

const Page = styled.div`
  --color-bg: #222639;
  --color-bg-deep: #1a1d2e;
  --color-surface: rgba(34, 38, 57, 0.8);
  --color-border: #2e3354;
  --color-border-strong: #3a3d60;
  --color-text: #e6e9ff;
  --color-text-muted: #aab2d8;
  --color-text-subtle: #8a92bd;
  --color-primary: #3559d4;
  --color-primary-hover: #4a6fe0;
  --color-accent: #42eacb;
  --color-focus: #42eacb;

  min-height: 100vh;
  background: radial-gradient(circle at top, #2a3050 0%, var(--color-bg) 55%, var(--color-bg-deep) 100%);
  color: var(--color-text);
  font-family: Roboto, -apple-system, 'Segoe UI', Arial, sans-serif;
  font-size: 16px;
  line-height: 1.6;

  a:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 3px;
    border-radius: 6px;
  }
`

const SkipLink = styled.a`
  position: absolute;
  left: 16px;
  top: -60px;
  background: var(--color-primary);
  color: #fff;
  padding: 10px 16px;
  border-radius: 8px;
  z-index: 100;
  text-decoration: none;

  &:focus {
    top: 16px;
  }
`

const Container = styled.div`
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 24px;
`

const Header = styled.header`
  position: sticky;
  top: 0;
  z-index: 50;
  background: rgba(34, 38, 57, 0.85);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid transparent;
  transition: border-color 0.15s;
`

const Nav = styled.nav`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 72px;
`

const Brand = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--color-text);
  font-weight: 700;
  font-size: 18px;
  text-decoration: none;

  img {
    width: 32px;
    height: 32px;
    border-radius: 8px;
  }
`

const NavLinks = styled.div`
  display: flex;
  align-items: center;
  gap: 24px;

  @media (max-width: 720px) {
    gap: 12px;

    .hide-small {
      display: none;
    }
  }
`

const TextLink = styled.a`
  color: var(--color-text-muted);
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;

  &:hover {
    color: var(--color-accent);
  }

  svg {
    font-size: 18px;
  }
`

const PrimaryButton = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--color-primary);
  color: #fff;
  text-decoration: none;
  padding: 14px 28px;
  border-radius: 999px;
  font-weight: 500;
  font-size: 16px;
  box-shadow: 0 8px 24px rgba(66, 109, 234, 0.35);
  transition: transform 0.15s, background 0.15s;

  &:hover {
    background: var(--color-primary-hover);
    transform: translateY(-1px);
  }

  svg {
    font-size: 20px;
  }
`

const SmallPrimaryButton = styled(PrimaryButton)`
  padding: 9px 18px;
  font-size: 14px;
  box-shadow: none;
`

const SecondaryButton = styled.a`
  display: inline-flex;
  align-items: center;
  border: 1.5px solid var(--color-border-strong);
  color: var(--color-text);
  text-decoration: none;
  padding: 13px 26px;
  border-radius: 999px;
  font-weight: 500;
  font-size: 16px;
  transition: border-color 0.15s, color 0.15s;

  &:hover {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }
`

const Hero = styled.section`
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  gap: 48px;
  align-items: center;
  padding: 72px 0 64px;

  @media (max-width: 880px) {
    grid-template-columns: 1fr;
    padding: 48px 0 40px;
    gap: 32px;
  }
`

const Eyebrow = styled.p`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 18px;
  padding: 6px 12px;
  border: 1px solid var(--color-border-strong);
  border-radius: 999px;
  font-size: 13px;
  color: var(--color-accent);
  font-weight: 500;
`

const H1 = styled.h1`
  font-size: clamp(40px, 5.6vw, 60px);
  line-height: 1.1;
  margin: 0 0 20px;
  font-weight: 700;
  letter-spacing: -0.5px;
  color: var(--color-text);
`

const Lead = styled.p`
  font-size: clamp(16px, 1.8vw, 19px);
  color: var(--color-text-muted);
  margin: 0 0 32px;
  max-width: 540px;
  line-height: 1.6;
`

const Actions = styled.div`
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
`

const Figure = styled.figure`
  margin: 0;
  position: relative;
  aspect-ratio: 16 / 10;
  border-radius: 14px;
  border: 1px dashed var(--color-border-strong);
  background: linear-gradient(160deg, rgba(66, 109, 234, 0.12), rgba(66, 224, 203, 0.06)), var(--color-bg-deep);
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px;
  color: var(--color-text-subtle);
  font-size: 14px;

  span {
    display: block;
    max-width: 280px;
  }
`

const Section = styled.section`
  padding: 56px 0;

  @media (max-width: 720px) {
    padding: 40px 0;
  }
`

const SectionHead = styled.div`
  text-align: center;
  max-width: 640px;
  margin: 0 auto 40px;

  h2 {
    font-size: 30px;
    line-height: 1.2;
    margin: 0 0 12px;
    font-weight: 600;
  }

  p {
    margin: 0;
    color: var(--color-text-muted);
  }
`

const FeatureRow = styled.div<{ $reverse?: boolean }>`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 48px;
  align-items: center;
  padding: 36px 0;

  & + & {
    border-top: 1px solid var(--color-border);
  }

  @media (max-width: 880px) {
    grid-template-columns: 1fr;
    gap: 24px;
  }

  ${(p) =>
    p.$reverse &&
    `
    > figure { order: 2; }
    @media (max-width: 880px) { > figure { order: 0; } }
  `}
`

const IconBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(66, 224, 203, 0.1);
  border: 1px solid var(--color-border);
  color: var(--color-accent);
  margin-bottom: 16px;

  svg {
    font-size: 24px;
  }
`

const FeatureText = styled.div`
  h3 {
    font-size: 24px;
    line-height: 1.25;
    margin: 0 0 12px;
    font-weight: 600;
  }

  p {
    margin: 0;
    color: var(--color-text-muted);
  }
`

const CardGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 18px;
`

const Card = styled.article`
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 14px;
  padding: 24px;
  transition: border-color 0.15s, transform 0.15s;

  &:hover {
    border-color: var(--color-accent);
    transform: translateY(-2px);
  }

  h3 {
    margin: 0 0 8px;
    font-size: 17px;
    font-weight: 600;
  }

  p {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 14px;
  }
`

const StepNumber = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #fff;
  font-weight: 700;
  font-size: 14px;
  margin-bottom: 12px;
`

const DeviceBand = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 18px;
`

const OpenSourceBand = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 24px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 14px;
  padding: 32px;

  h2 {
    margin: 0 0 8px;
    font-size: 24px;
    font-weight: 600;
  }

  p {
    margin: 0;
    color: var(--color-text-muted);
    max-width: 560px;
  }
`

const FinalCta = styled.section`
  text-align: center;
  padding: 72px 0 56px;

  h2 {
    font-size: 34px;
    margin: 0 0 24px;
    font-weight: 600;
  }
`

const Footer = styled.footer`
  background: var(--color-bg-deep);
  border-top: 1px solid var(--color-border);
  padding: 28px 0 36px;
  color: var(--color-text-subtle);
  font-size: 13px;
`

const FooterRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
`

const FooterLinks = styled.nav`
  display: flex;
  gap: 20px;
  flex-wrap: wrap;

  a {
    color: var(--color-text-subtle);
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;

    &:hover {
      color: var(--color-accent);
    }
  }
`

function ScreenshotPlaceholder({ label }: { label: string }) {
  return (
    <Figure role="img" aria-label={`Placeholder for screenshot: ${label}`}>
      <span>Screenshot placeholder: {label}</span>
    </Figure>
  )
}

const features = [
  {
    icon: <VideocamOutlined />,
    title: 'Conversations start when you walk up.',
    text: 'Video connects automatically when you are near someone and ends when you move apart. No scheduling and no waiting room.',
    shot: 'two people talking up close, with video tiles',
  },
  {
    icon: <MeetingRoomOutlined />,
    title: 'Your status follows where you are.',
    text: 'Available, Away and In meeting update on their own. Step into a meeting room and your team sees it. After five minutes without moving, you switch to Away.',
    shot: 'meeting room zone with the team roster showing status',
  },
  {
    icon: <ScreenShareOutlined />,
    title: 'Share screens and sketch together.',
    text: 'Sit at a computer to share your screen with people nearby. Open a whiteboard at any board in the office. Chat in the room, with messages shown above your character.',
    shot: 'screen sharing at a desk and an open whiteboard',
  },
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

function Landing() {
  return (
    <Page>
      <GlobalStyle />
      <SkipLink href="#main">Skip to content</SkipLink>

      <Header>
        <Container>
          <Nav aria-label="Main">
            <Brand href="/">
              <img src="/logo192.png" alt="" />
              Workverse
            </Brand>
            <NavLinks>
              <TextLink className="hide-small" href="#features">Features</TextLink>
              <TextLink className="hide-small" href="#how-it-works">How it works</TextLink>
              <TextLink href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                <GitHub fontSize="small" />
                <span className="hide-small">GitHub</span>
              </TextLink>
              <SmallPrimaryButton href="/play">Enter the office</SmallPrimaryButton>
            </NavLinks>
          </Nav>
        </Container>
      </Header>

      <main id="main" tabIndex={-1} style={{ outline: 'none' }}>
        <Container>
          <Hero>
            <div>
              <Eyebrow>Open-source virtual office</Eyebrow>
              <H1>Your team's office, online.</H1>
              <Lead>
                Workverse is a virtual office for distributed teams. Walk to a colleague to start a video call, step into a meeting room to show you are busy, and share your screen from any desk.
              </Lead>
              <Actions>
                <PrimaryButton href="/play">
                  Enter the office
                  <ArrowForward />
                </PrimaryButton>
                <SecondaryButton href="#how-it-works">See how it works</SecondaryButton>
              </Actions>
            </div>
            <ScreenshotPlaceholder label="hero, the office with video tiles" />
          </Hero>

          <Section id="features" aria-labelledby="features-title">
            <SectionHead>
              <h2 id="features-title">Built for the way teams actually talk</h2>
              <p>Presence, focus and shared tools, in one room you can walk around.</p>
            </SectionHead>
            {features.map((feature, index) => (
              <FeatureRow key={feature.title} $reverse={index % 2 === 1}>
                <FeatureText>
                  <IconBadge aria-hidden="true">{feature.icon}</IconBadge>
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                </FeatureText>
                <ScreenshotPlaceholder label={feature.shot} />
              </FeatureRow>
            ))}
          </Section>

          <Section aria-labelledby="devices-title">
            <SectionHead>
              <h2 id="devices-title">Works on the device you have</h2>
              <p>Full keyboard controls on a laptop, and a touch joystick on a phone.</p>
            </SectionHead>
            <DeviceBand>
              <Card>
                <IconBadge aria-hidden="true"><KeyboardOutlined /></IconBadge>
                <h3>Desktop</h3>
                <p>Move with the arrow keys or W, A, S, D. Press E to sit down or use an item, and R to open a computer or whiteboard.</p>
              </Card>
              <Card>
                <IconBadge aria-hidden="true"><SmartphoneOutlined /></IconBadge>
                <h3>Phone and tablet</h3>
                <p>A touch joystick appears on touch screens, so you can walk around and join calls from your phone.</p>
              </Card>
            </DeviceBand>
          </Section>

          <Section id="how-it-works" aria-labelledby="how-title">
            <SectionHead>
              <h2 id="how-title">Get started in three steps</h2>
              <p>No install. Open the office in your browser.</p>
            </SectionHead>
            <CardGrid>
              {steps.map((step, index) => (
                <Card key={step.title}>
                  <StepNumber aria-hidden="true">{index + 1}</StepNumber>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </Card>
              ))}
            </CardGrid>
          </Section>

          <Section aria-labelledby="open-source-title">
            <OpenSourceBand>
              <div>
                <h2 id="open-source-title">Open source under the MIT License</h2>
                <p>Read the code, run the server yourself with Docker, or contribute on GitHub.</p>
              </div>
              <Actions>
                <SecondaryButton href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                  <GitHub fontSize="small" style={{ marginRight: 8 }} />
                  View on GitHub
                </SecondaryButton>
                <SecondaryButton href={COFFEE_URL} target="_blank" rel="noopener noreferrer">
                  <LocalCafeOutlined fontSize="small" style={{ marginRight: 8 }} />
                  Buy me a coffee
                </SecondaryButton>
              </Actions>
            </OpenSourceBand>
          </Section>

          <FinalCta aria-labelledby="final-title">
            <h2 id="final-title">Step into the office.</h2>
            <PrimaryButton href="/play">
              Enter the office
              <ArrowForward />
            </PrimaryButton>
          </FinalCta>
        </Container>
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
              <a href={COFFEE_URL} target="_blank" rel="noopener noreferrer">
                <LocalCafeOutlined fontSize="small" />
                Buy me a coffee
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

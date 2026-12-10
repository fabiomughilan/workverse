import React from 'react'
import styled from 'styled-components'
import VideocamOutlined from '@mui/icons-material/VideocamOutlined'
import ChatOutlined from '@mui/icons-material/ChatOutlined'
import GroupsOutlined from '@mui/icons-material/GroupsOutlined'
import ScreenShareOutlined from '@mui/icons-material/ScreenShareOutlined'
import MeetingRoomOutlined from '@mui/icons-material/MeetingRoomOutlined'
import DrawOutlined from '@mui/icons-material/DrawOutlined'
import LinkOutlined from '@mui/icons-material/LinkOutlined'
import GitHub from '@mui/icons-material/GitHub'
import LocalCafeOutlined from '@mui/icons-material/LocalCafeOutlined'

const features = [
  {
    icon: <VideocamOutlined />,
    title: 'Video when you are close',
    text: 'Walk up to a teammate and your video connects. Walk away and it ends.',
  },
  {
    icon: <ChatOutlined />,
    title: 'Chat in the office',
    text: 'Message people in the room, or send a quick note that shows above your character.',
  },
  {
    icon: <MeetingRoomOutlined />,
    title: 'Meeting rooms',
    text: 'Step into a marked meeting room and your status updates to In meeting automatically.',
  },
  {
    icon: <ScreenShareOutlined />,
    title: 'Share your screen',
    text: 'Sit down at a computer to share your screen with the people around you.',
  },
  {
    icon: <DrawOutlined />,
    title: 'Whiteboards',
    text: 'Open a whiteboard to sketch ideas together without leaving the office.',
  },
  {
    icon: <GroupsOutlined />,
    title: 'See your team',
    text: 'A live roster shows who is available, away or in a meeting, with job titles.',
  },
]

const steps = [
  { title: 'Pick a room', text: 'Join the public lobby or create your own, with an optional password.' },
  { title: 'Set up your character', text: 'Choose a name, job title and avatar, then check your camera.' },
  { title: 'Walk around', text: 'Move with the arrow keys or WASD and start talking to people nearby.' },
]

const Page = styled.div`
  min-height: 100vh;
  overflow-y: auto;
  background: radial-gradient(circle at top, #2a3050 0%, #222639 55%, #1a1d2e 100%);
  color: #e6e9ff;
  font-family: Roboto, Arial, sans-serif;
`

const Container = styled.div`
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 24px;
`

const Nav = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 0;
`

const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  font-size: 18px;
  letter-spacing: 0.3px;

  img {
    width: 32px;
    height: 32px;
    border-radius: 8px;
  }
`

const NavLink = styled.a`
  color: #c8d0ff;
  text-decoration: none;
  font-size: 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;

  &:hover {
    color: #42eacb;
  }
`

const Hero = styled.section`
  text-align: center;
  padding: 72px 0 56px;
`

const Title = styled.h1`
  font-size: clamp(40px, 6vw, 64px);
  line-height: 1.1;
  margin: 0 0 20px;
  font-weight: 700;
  background: linear-gradient(90deg, #8fb0ff, #42eacb);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
`

const Subtitle = styled.p`
  font-size: clamp(16px, 2vw, 20px);
  color: #b9c0e8;
  max-width: 640px;
  margin: 0 auto 36px;
  line-height: 1.6;
`

const Actions = styled.div`
  display: flex;
  justify-content: center;
  gap: 14px;
  flex-wrap: wrap;
`

const PrimaryButton = styled.a`
  background: #426dea;
  color: #fff;
  text-decoration: none;
  padding: 14px 28px;
  border-radius: 999px;
  font-weight: 600;
  font-size: 16px;
  box-shadow: 0 8px 24px rgba(66, 109, 234, 0.35);
  transition: transform 0.15s, background 0.15s;

  &:hover {
    background: #5a80f0;
    transform: translateY(-1px);
  }
`

const SecondaryButton = styled.a`
  border: 1.5px solid #3a3d60;
  color: #c8d0ff;
  text-decoration: none;
  padding: 13px 26px;
  border-radius: 999px;
  font-weight: 500;
  font-size: 16px;

  &:hover {
    border-color: #42eacb;
    color: #42eacb;
  }
`

const SectionTitle = styled.h2`
  text-align: center;
  font-size: 28px;
  margin: 0 0 32px;
  font-weight: 600;
`

const Section = styled.section`
  padding: 40px 0;
`

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 18px;
`

const Card = styled.div`
  background: rgba(34, 38, 57, 0.8);
  border: 1px solid #2e3354;
  border-radius: 14px;
  padding: 24px;
  transition: border-color 0.15s, transform 0.15s;

  &:hover {
    border-color: #42eacb;
    transform: translateY(-2px);
  }

  svg {
    color: #42eacb;
    font-size: 30px;
    margin-bottom: 12px;
  }

  h3 {
    margin: 0 0 8px;
    font-size: 17px;
    font-weight: 600;
  }

  p {
    margin: 0;
    color: #aab2d8;
    font-size: 14px;
    line-height: 1.6;
  }
`

const StepList = styled.ol`
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 18px;
  counter-reset: step;
`

const Step = styled.li`
  counter-increment: step;
  background: rgba(34, 38, 57, 0.8);
  border: 1px solid #2e3354;
  border-radius: 14px;
  padding: 24px;

  &::before {
    content: counter(step);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: #426dea;
    color: #fff;
    font-weight: 700;
    margin-bottom: 12px;
  }

  h3 {
    margin: 0 0 8px;
    font-size: 17px;
    font-weight: 600;
  }

  p {
    margin: 0;
    color: #aab2d8;
    font-size: 14px;
    line-height: 1.6;
  }
`

const Footer = styled.footer`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  border-top: 1px solid #2e3354;
  margin-top: 48px;
  padding: 24px 0 40px;
  color: #8a92bd;
  font-size: 13px;
`

const FooterLinks = styled.div`
  display: flex;
  gap: 20px;

  a {
    color: #8a92bd;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;

    &:hover {
      color: #42eacb;
    }
  }
`

function Landing() {
  return (
    <Page>
      <Container>
        <Nav>
          <Brand>
            <img src="/logo192.png" alt="" />
            Workverse
          </Brand>
          <NavLink href="https://github.com/fabiomughilan/Workverse" target="_blank" rel="noopener noreferrer">
            <GitHub fontSize="small" />
            GitHub
          </NavLink>
        </Nav>

        <Hero>
          <Title>Your office, online.</Title>
          <Subtitle>
            Workverse is a virtual office where your team meets, chats and shares screens. Walk up to someone to start a video call.
          </Subtitle>
          <Actions>
            <PrimaryButton href="/play">Enter the office</PrimaryButton>
            <SecondaryButton href="https://www.buymeacoffee.com/Workverse" target="_blank" rel="noopener noreferrer">
              Support the project
            </SecondaryButton>
          </Actions>
        </Hero>

        <Section aria-labelledby="features-title">
          <SectionTitle id="features-title">Everything your team needs in one room</SectionTitle>
          <Grid>
            {features.map((feature) => (
              <Card key={feature.title}>
                {feature.icon}
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </Card>
            ))}
          </Grid>
        </Section>

        <Section aria-labelledby="steps-title">
          <SectionTitle id="steps-title">Get started in three steps</SectionTitle>
          <StepList>
            {steps.map((step) => (
              <Step key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </Step>
            ))}
          </StepList>
        </Section>

        <Footer>
          <span>Workverse</span>
          <FooterLinks>
            <a href="https://github.com/fabiomughilan/Workverse" target="_blank" rel="noopener noreferrer">
              <GitHub fontSize="small" />
              GitHub
            </a>
            <a href="https://www.buymeacoffee.com/Workverse" target="_blank" rel="noopener noreferrer">
              <LocalCafeOutlined fontSize="small" />
              Buy me a coffee
            </a>
            <a href="/play">
              <LinkOutlined fontSize="small" />
              Open the game
            </a>
          </FooterLinks>
        </Footer>
      </Container>
    </Page>
  )
}

export default Landing

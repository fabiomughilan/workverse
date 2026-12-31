import React, { ReactNode } from 'react'
import styled from 'styled-components'

import { SIDEWAYS, workspaceText, ws } from '../theme/workspace'

// The picture goes above the form, unless the screen is too short for that.
const STACKED = '(max-width: 519px), (max-width: 900px) and (min-height: 501px)'

// Signing in, choosing a team and connecting: a white panel, with the office in its garden beside it.
const Screen = styled.main`
  ${workspaceText}
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow-y: auto;
  display: grid;
  grid-template-columns: 42% 58%;
  background: ${ws.lawn};

  @media ${STACKED} {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr;
  }

  @media ${SIDEWAYS} {
    grid-template-columns: minmax(300px, 54%) minmax(0, 1fr);
  }
`

const Side = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 100vh;
  padding: 28px clamp(28px, 4.5vw, 64px);
  background: ${ws.paper};

  .middle {
    width: 100%;
    max-width: 400px;
    margin: auto 0;
    padding: 32px 0;
  }

  h1 {
    margin: 0 0 14px -0.04em;
    font-size: clamp(48px, 5.4vw, 80px);
    font-weight: 800;
    letter-spacing: -0.055em;
    line-height: 0.95;
    text-wrap: balance;
  }

  .small {
    margin: 0;
    font-size: 14px;
    color: ${ws.inkSoft};
  }

  @media ${STACKED} {
    /* A sheet over the picture, with the form in the middle of it. */
    z-index: 1;
    min-height: 0;
    margin-top: -20px;
    padding: 18px max(20px, calc(50% - 230px)) max(24px, env(safe-area-inset-bottom));
    border-radius: 20px 20px 0 0;

    h1 {
      font-size: 44px;
    }

    .middle {
      max-width: none;
      margin: 0;
      padding: 20px 0 24px;
    }
  }

  @media ${SIDEWAYS} {
    padding: 12px 24px;

    h1 {
      font-size: 34px;
    }

    .middle {
      padding: 10px 0 14px;
    }
  }

  /* The installed app has no browser around it. */
  @media (display-mode: standalone) {
    > .small {
      display: none;
    }
  }
`

export const Brand = styled.a`
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 10px;
  min-height: 44px;
  border-radius: 8px;
  color: inherit;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.03em;
  text-decoration: none;

  img {
    display: block;
    width: 34px;
    height: 34px;
    border-radius: 9px;
  }
`

// Stays in place while a long panel scrolls.
const View = styled.div`
  position: sticky;
  top: 0;
  height: 100vh;
  overflow: hidden;
  display: flex;
  align-items: center;

  img {
    display: block;
    flex: none;
    width: 136%;
    height: auto;
    margin-left: -18%;
    image-rendering: pixelated;
  }

  @media ${STACKED} {
    order: -1;
    position: static;
    height: clamp(150px, 30vh, 440px);

    img {
      width: max(135%, 620px);
      margin-left: calc(50% - max(67.5%, 310px));
    }
  }

  /* Fills the height, with the middle of the office in view. */
  @media ${SIDEWAYS} {
    img {
      width: 240vh;
      margin-left: calc(50% - 120vh);
    }
  }
`

export default function FrontDoor({ children }: { children: ReactNode }) {
  return (
    <Screen>
      <Side>
        <Brand href="/">
          <img src="/logo-mark.svg" alt="" />
          Workverse
        </Brand>
        <div className="middle">{children}</div>
        <p className="small">Workverse runs in your browser.</p>
      </Side>
      <View>
        <img src="/workspace/front-door.webp" width={2880} height={1400} alt="" />
      </View>
    </Screen>
  )
}

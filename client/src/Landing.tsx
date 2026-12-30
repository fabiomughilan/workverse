import '@fontsource-variable/geist'
import React, { useEffect, useRef } from 'react'
import { FLOORS } from './studio/render'
import { mountPage } from './landing/page'
import './landing/kit/living.css'
import './landing/landing.css'

// The words come from landing/story.md and the look from landing/direction.md. Read both before changing this page.

const GITHUB_URL = 'https://github.com/fabiomughilan/Workverse'
const FLOOR_CHOICES = ['wood-peach', 'carpet-green', 'check-sky', 'carpet-rose', 'wood-walnut'].map((id) => FLOORS.find((f) => f.id === id)!)

const QUESTIONS: [string, React.ReactNode][] = [
  ['What does it cost?', 'Nothing. Workverse is free and open source under the MIT licence.'],
  ['Is my camera on all day?', 'No. It’s off until you turn it on. A call starts when somebody presses Call and the other person accepts.'],
  ['What if I walk away in the middle of a call?', 'You keep talking. The call ends when one of you ends it.'],
  ['Does it work on a phone?', 'Yes, in the browser, with a joystick under your thumb. A computer is better for sharing a screen.'],
  ['How does my team get in?', 'Make a team, then send them the code.'],
  ['Can we run it ourselves?', <>Yes. The code is <a href={GITHUB_URL}>on GitHub</a> and the server runs in Docker.</>],
]

const Enter = ({ big }: { big?: boolean }) => (
  <a className={big ? 'btn btn-big' : 'btn'} href="/play">
    Enter the office
  </a>
)

export default function Landing() {
  const root = useRef<HTMLElement>(null)

  useEffect(() => {
    // The kit takes the headlines apart into letters, so it must start once only.
    let stop = () => {}
    const timer = setTimeout(() => (stop = mountPage(root.current!)))
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [])

  return (
    <main data-living ref={root} className="page">
      <a className="skip" href="#questions">Skip to the questions</a>
      <header className="bar">
        <a className="brand" href="/">
          <img src="/logo-mark.svg" alt="" width={32} height={32} />
          Workverse
        </a>
        <Enter />
      </header>
      <div data-cards='{"count":88,"phoneCount":88,"size":190,"phoneSize":132,"ratio":0.664,"radius":0.05,"gloss":0,"shadow":0.16,"cell":[420,279]}' />

      <section className="hero" data-track data-sky="0 #1b3240, .12 #1b3240, .42 #b98f8d, .72 #d9eed9, 1 #d9eed9">
        <div data-pin>
          <div className="office" data-office="hero" role="img" aria-label="A small office seen from above, with one lamp on and one person at a desk"><canvas /></div>
          <div className="hero-words">
            <h1>Somebody’s in.</h1>
            <div className="hero-lead">
              <p>Workverse is an online office for remote teams. See who’s around, walk over, and talk.</p>
              <Enter big />
              <small>Runs in your browser. Free and open source.</small>
            </div>
          </div>
        </div>
      </section>

      <section className="turn" data-track data-sky="0 #dfe6fb, .16 #dfe6fb, .38 #3f51d6, .399 #3f51d6, .4 #d9eed9, 1 #d9eed9">
        <div data-pin>
          <div className="fill" data-beat="0 .15" data-fade>
            <div className="question">
              <h2>Which logo goes on the invoice?</h2>
              <p>Nancy knows. It would take her ten seconds.</p>
            </div>
          </div>
          <div className="fill" data-beat=".155 .4">
            <h2 className="thursday" data-keep>How’s Thursday?</h2>
            <i className="fill" data-form="pile" data-stiffness="70" />
          </div>
          <div className="fill" data-beat=".4 .56">
            <h2 className="walk" data-act="slam" data-by=".5">Walk over.</h2>
            <i data-form="none" />
          </div>
          <div className="fill top" data-beat=".56 1">
            <div className="office" data-office="intro" role="img" aria-label="The same office in daylight, with everyone at their desks"><canvas /></div>
            <i className="fill" data-form="floor" data-stiffness="60" data-damping="0.9" />
            <div className="intro-words" data-keep>
              <h2>It’s an office. <br />It opens in a tab.</h2>
              <p>Everyone on your team is a small person in it. You can see who’s in and who’s busy.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="ask" data-ask data-stage="start" data-sky="#d9eed9">
        <h2>Go on. Ask Nancy.</h2>
        <div className="ask-bar">
          <p data-line role="status">Click or tap the floor to walk. Get close, then call.</p>
          <button type="button" className="btn btn-big" data-action>Walk over to Nancy</button>
        </div>
        <div className="stage">
        <div className="field" data-field tabIndex={0} role="group" aria-label="The office. Use the arrow keys to walk, and T to call when you are close to Nancy.">
          <canvas />
        </div>
        <div className="call" data-call hidden>
          <figure><i className="face you" /><figcaption>You</figcaption><q>Which logo goes on the invoice?</q></figure>
          <figure><i className="face nancy" /><figcaption>Nancy</figcaption><q className="answer">The yellow one.</q></figure>
        </div>
        </div>
      </section>

      <section className="why" data-sky="#d9eed9">
        <p data-act="light" data-dim=".3">
          Nobody misses the commute. What you miss is turning round in your chair. Hearing a laugh in the kitchen. Knowing, without
          asking, that now is a bad time. A chat window can’t show you a room. So here is a room.
        </p>
      </section>

      <section className="day" data-track data-sky="0 #d9eed9, .5 #d9eed9, .78 #f0c9a0, .9 #8d6f7c, 1 #26324a">
        <div data-pin>
          <div className="office" data-office="day" role="img" aria-label="The office through a day, from morning to evening"><canvas /></div>
          <ol className="steps">
            <li data-beat="0 .25" data-fade>
              <h2>See who’s in.</h2>
              <p>Everyone has a dot. Green is free, red is busy, and stepping into a meeting room sets yours for you.</p>
            </li>
            <li data-beat=".25 .5" data-fade>
              <h2>Leave Adam alone.</h2>
              <p>He has Do Not Disturb on. Nobody can wave or call until he’s done. A chat message will wait.</p>
            </li>
            <li data-beat=".5 .75" data-fade>
              <h2>Show them.</h2>
              <p>Sit at a computer and share your screen, or open the whiteboard. No link to send.</p>
            </li>
            <li data-beat=".75 1" data-fade>
              <h2>Move the sofa.</h2>
              <p>If you run the team, you build the office. Rooms, desks, plants, a cat. Pick a kitchen floor and see.</p>
              <div className="floors" data-floors role="group" aria-label="Kitchen floor">
                {FLOOR_CHOICES.map((f, i) => (
                  <button key={f.id} type="button" data-floor={f.id} aria-pressed={i === 0} aria-label={f.name} title={f.name} style={{ background: f.color }} />
                ))}
              </div>
            </li>
          </ol>
          <div className="shared" data-beat=".55 .74" data-fade aria-hidden="true">
            <b>Lucy is sharing</b>
            <div className="invoice">
              <span><img src="/logo-mark.svg" alt="" width={34} height={34} /> Invoice</span>
              <i /><i /><i /><i />
            </div>
          </div>
        </div>
      </section>

      <section className="questions" id="questions" data-sky="#26324a">
        <h2>Before you ask.</h2>
        <div>
          {QUESTIONS.map(([question, answer], i) => (
            <details key={question} name="questions" open={i === 0}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="close" data-track data-sky="0 #26324a, .1 #26324a, .55 #d9eed9, 1 #d9eed9">
        <div data-pin>
          <div className="office" data-office="close" role="img" aria-label="The office in full daylight. Everyone is in, and one chair is free."><canvas /></div>
          <div className="close-words">
            <h2>There’s a chair free.</h2>
            <div className="close-act">
              <Enter big />
              <small>Runs in your browser. Free and open source.</small>
            </div>
          </div>
        </div>
      </section>
      <footer data-sky="#d9eed9">
        <span>Workverse is released under the MIT licence.</span>
        <a href={GITHUB_URL}>GitHub</a>
      </footer>
    </main>
  )
}

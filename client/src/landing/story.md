# Story: Workverse

**In one plain sentence:** Workverse is an online office for remote teams: you see who is in, walk over to them, and talk.
**For:** someone on a remote team of five to thirty who has one small question and no good way to ask it.
**Goal of the page:** open the office at /play
**Status today:** live. Open source under MIT.

## Spine

- **Love:** working near people you like. Asking over your shoulder and getting on with it.
- **Villain:** "How's Thursday?" A meeting invite for a question that takes ten seconds.
- **Turn:** "Walk over."
- **New life:** you ask, she answers, you go back to your desk.
- **One action:** Enter the office
- **The living thing:** a small office with a light on. It stands for: somebody is in today.

**Arc:** Give me my life back, bent: the visitor asks the question themselves in the middle.
**Voice:** it is plain, dry, warm. It is never excited about technology.

## Flow

### 1. Hook
- **Job:** Hook
- **Feels like:** arriving early and seeing a window lit
- **Seen:** the office from above, before sunrise. One desk lamp. Lucy is at her desk. A cat.
- **Moves:** the lamp flickers a little, screens glow, the cat breathes. Scroll and the sun comes up while Adam, Nancy and Ash walk in.
- **Hand-over to next:** colour. Morning light becomes the pale blue of a calendar.
- **Holds for:** 2 screens
- **On a phone:** words on top, the office cropped and bigger below
- **Without motion:** the lit office at dawn

> **Headline:** Somebody's in.
> **Text:** Workverse is an online office for remote teams. See who's around, walk over, and talk.
> **Button:** Enter the office
> **Small print:** Runs in your browser. Free and open source.

### 2. The question
- **Job:** Mirror
- **Seen:** the question, alone
- **Hand-over to next:** sentence. The answer is an invite.
- **Holds for:** 1

> **Headline:** Which logo goes on the invoice?
> **Text:** Nancy knows. It would take her ten seconds.

### 3. Thursday
- **Job:** Pile-up
- **Seen:** calendar invites. More, closer, moved, moved again.
- **Moves:** they swarm harder the further you scroll, and the blue deepens
- **Hand-over to next:** cut
- **Holds for:** 1.4

> **Headline:** How's Thursday?

### 4. Walk over
- **Job:** Turn, then Introduction
- **Seen:** two words. Then the invites fly down, land flat, and each one becomes a piece of the office floor.
- **Hand-over to next:** object. The same office, and now you are standing in it.
- **Holds for:** 2.4

> **Headline:** Walk over.
> **Headline:** It's an office. It opens in a tab.
> **Text:** Everyone on your team is a small person in it. You can see who's in and who's busy.

### 5. Ask her
- **Job:** Touch
- **Seen:** the office. You are at the door, Nancy is at her desk. Click the floor, use the arrow keys, or press the button. When you are close, call her. She answers.
- **Holds for:** no pinning

> **Headline:** Go on. Ask Nancy.
> **Text:** Click or tap the floor to walk. Get close, then call.
> **Button:** Walk over to Nancy
> **Text:** Asked and answered in 9 seconds. Thursday is free again.

### 6. Why
- **Job:** Reason
- **Moves:** words light up as you read

> **Text:** Nobody misses the commute. What you miss is turning round in your chair. Hearing a laugh in the kitchen. Knowing, without asking, that now is a bad time. A chat window can't show you a room. So here is a room.

### 7. A day in it
- **Job:** Day
- **Seen:** the same office, the camera moving through it, the light going from morning to evening
- **Hand-over to next:** time. It is evening.
- **Holds for:** 5

> **Headline:** See who's in.
> **Text:** Everyone has a dot. Green is free, red is busy, and stepping into a meeting room sets yours for you.
> **Headline:** Leave Adam alone.
> **Text:** He has Do Not Disturb on. Nobody can wave or call until he's done. A chat message will wait.
> **Headline:** Show them.
> **Text:** Sit at a computer and share your screen, or open the whiteboard. No link to send.
> **Headline:** Move the sofa.
> **Text:** The office is yours to build. Rooms, desks, plants, a cat. Pick a floor and see.

### 8. Questions
- **Job:** Doubts

> **Headline:** Before you ask.
> **Text:** What does it cost? Nothing. Workverse is free and open source under the MIT licence.
> **Text:** Is my camera on all day? No. It is off until you turn it on. A call starts when somebody presses Call and the other person accepts.
> **Text:** What if I walk away in the middle of a call? You keep talking. The call ends when one of you ends it.
> **Text:** Does it work on a phone? Yes, in the browser, with a joystick under your thumb. A computer is better for sharing a screen.
> **Text:** How does my team get in? Make a team, then send them the code.
> **Text:** Can we run it ourselves? Yes. The code is on GitHub and the server runs in Docker.

### 9. Close
- **Job:** Close
- **Seen:** the office from the start, in full daylight. Everyone is in. One chair is empty, with a light on it.

> **Headline:** There's a chair free.
> **Button:** Enter the office
> **Small print:** Runs in your browser. Free and open source.

## Every other word

| Place | Text |
|---|---|
| Page title | Workverse. An online office for your team |
| Description for search and sharing (under 155 characters) | An online office for remote teams. See who's in, walk over, and talk. Free, open source, and it runs in your browser. |
| Skip link | Skip to the questions |
| Calling | Calling Nancy… |
| Nancy answers | The yellow one. |
| Start again | Ask again |
| Do not disturb | Adam has Do Not Disturb on |
| Footer | Workverse is released under the MIT licence. |
| Picture description | A small office seen from above, with one lamp on and one person at a desk |

## Claims

| Claim | True because | Checked |
|---|---|---|
| Free | No payment, plan or price anywhere in the client or server | yes |
| MIT licence | LICENSE | yes |
| Runs in the browser | It is a web page | yes |
| Step into a meeting room and your status changes | Network.ts, shownStatus with inMeetingRoom | yes |
| Do Not Disturb blocks wave and call, chat still works | PersonActions.tsx | yes |
| Calls start with a press and an accept | NearbyTalk.tsx, WebRTC.acceptCall | yes |
| The call survives walking away | Agreed behaviour, ends with Cut call | yes |
| Screen share from a computer, shared whiteboard | ComputerDialog, WhiteboardDialog | yes |
| You can build the office | Office Studio, live since PR 44 | yes |
| Joystick on a phone | MobileVirtualJoystick | yes |
| Join a team with a code | teams.ts, TEAM_CODE_COLLECTION | yes |
| Server runs in Docker | docker-compose.yml | yes |

## Decisions and gaps

- **Assumed:** the visitor is a team member or lead, not a buyer in procurement.
- **Example people:** Adam, Ash, Lucy and Nancy are the four avatars in the product, not customers.
- **Left out on purpose:** user counts, reviews and logos (there are none to show yet), and who keeps the whiteboard. It runs on a public service, wbo.ophir.dev.
- **Fixed from the old page:** it said video connects by itself when you stand close and ends when you move apart. Neither is true now.

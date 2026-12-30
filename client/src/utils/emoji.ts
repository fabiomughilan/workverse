// The emoji you can pick in chat, with the words that find them.
export interface EmojiEntry {
  emoji: string
  words: string
}

export const QUICK_REACTIONS = [
  { emoji: '👍', name: 'thumbs up' },
  { emoji: '❤️', name: 'heart' },
  { emoji: '😄', name: 'smile' },
  { emoji: '🎉', name: 'party' },
]

const list = (all: string): EmojiEntry[] =>
  all.split('|').map((one) => {
    const gap = one.indexOf(' ')
    return { emoji: one.slice(0, gap), words: one.slice(gap + 1) }
  })

export const EMOJI_GROUPS: { name: string; emoji: EmojiEntry[] }[] = [
  {
    name: 'Smileys',
    emoji: list(
      '😀 grin happy|😄 smile happy|😁 beam grin|😆 laugh|😅 sweat phew|😂 joy tears laugh|' +
      '🤣 rofl laugh|🙂 slight smile|😉 wink|😊 blush smile|😇 angel halo|🥰 love hearts|' +
      '😍 heart eyes love|😘 kiss|😋 yum tasty|😜 tongue joke|🤪 zany silly|🤗 hug|' +
      '🤔 think hmm|🤨 eyebrow doubt|😐 neutral|😬 grimace awkward|🙄 eye roll|😏 smirk|' +
      '😌 relieved calm|😴 sleep tired|🤯 mind blown|😎 cool sunglasses|🥳 party celebrate|🤓 nerd|' +
      '😮 wow surprised|😱 scream shock|😳 flushed|🥺 please pleading|😢 cry sad|😭 sob cry|' +
      '😤 huff proud|😡 angry mad|🤒 sick ill|🤧 sneeze cold|🫡 salute yes|🫠 melting'
    ),
  },
  {
    name: 'People',
    emoji: list(
      '👍 thumbs up yes good like|👎 thumbs down no bad|👏 clap applause well done|🙌 raised hands hooray|🙏 thanks please pray|👋 wave hello bye|' +
      '👌 ok perfect|✌️ peace|🤞 fingers crossed luck|🤝 handshake deal|💪 strong muscle|🫶 heart hands love|' +
      '👀 eyes looking|🧠 brain smart|🙋 raise hand question|🤷 shrug|🤦 facepalm|💃 dance|' +
      '🏃 run late|👶 baby'
    ),
  },
  {
    name: 'Animals and nature',
    emoji: list(
      '🐶 dog|🐱 cat|🦊 fox|🐻 bear|🐼 panda|🐸 frog|' +
      '🐵 monkey|🦄 unicorn|🐝 bee|🐢 turtle|🐙 octopus|🦆 duck|' +
      '🌱 seedling plant grow|🌳 tree|🌸 blossom flower|🌻 sunflower|☀️ sun sunny|🌙 moon night|' +
      '🌧️ rain|❄️ snow cold|🌈 rainbow|🔥 fire hot great|⚡ lightning fast|✨ sparkles new'
    ),
  },
  {
    name: 'Food and drink',
    emoji: list(
      '☕ coffee|🍵 tea|🍕 pizza lunch|🍔 burger|🍟 fries|🌮 taco|' +
      '🍜 noodles ramen|🍣 sushi|🥗 salad|🍎 apple|🍌 banana|🍓 strawberry|' +
      '🥑 avocado|🍪 cookie|🍩 donut|🎂 cake birthday|🍫 chocolate|🍿 popcorn|' +
      '🍺 beer|🍷 wine|🥂 cheers toast|🍾 champagne celebrate'
    ),
  },
  {
    name: 'Work',
    emoji: list(
      '✅ done check yes|❌ no cross|❗ important|❓ question|⚠️ warning|🚀 rocket launch ship|' +
      '🎯 target goal|💡 idea|📌 pin|📎 paperclip file|📅 calendar date|⏰ alarm time|' +
      '⏳ hourglass waiting|💻 laptop computer|🖥️ screen|📱 phone|📞 call|📧 email|' +
      '📝 note write|📈 chart up growth|📉 chart down|🐛 bug|🔧 wrench fix|🔒 lock secure|' +
      '🔑 key|🔍 search find|📦 package|🗑️ bin delete|🏠 home|🏢 office'
    ),
  },
  {
    name: 'Hearts and fun',
    emoji: list(
      '❤️ heart love red|🧡 orange heart|💛 yellow heart|💚 green heart|💙 blue heart|💜 purple heart|' +
      '🖤 black heart|💔 broken heart|💯 hundred perfect|🎉 party tada celebrate|🎊 confetti|🎁 gift present|' +
      '🏆 trophy win|🥇 medal first|⭐ star|🎵 music|🎮 game|⚽ football|' +
      '🏀 basketball|🎨 art design|📷 camera photo|✈️ plane travel|🏖️ beach holiday|💤 sleep zzz'
    ),
  },
]

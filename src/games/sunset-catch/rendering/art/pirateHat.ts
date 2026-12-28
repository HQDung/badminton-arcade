// The angler's straw hat for the Pirate Cannon: a square crown with round edges on the same square head,
// in the hat's own colours (gold straw, red band, brown under the brim).
const pirateHat =
  '<path fill="#a76732" d="M211 66 H263 V67.6 Q263 69.8 260.8 69.8 H213.2 Q211 69.8 211 67.6Z"/>' +
  '<path fill="#efbd55" d="M220 64.5 L220.6 57 Q220.9 53.6 224.3 53.6 H246.7 Q250.1 53.6 250.4 57 L251 64.5Z"/>' +
  '<path fill="#f7d27c" d="M242.6 53.6 H246.7 Q250.1 53.6 250.4 57 L251 64.5 H243.2Z"/>' +
  '<path fill="#ce4039" d="M220.3 60 H250.7 L251 64.5 H220Z"/>' +
  '<path fill="#efbd55" d="M213.1 63.4 H260.9 Q263.2 63.4 263.2 65.5 Q263.2 67.6 260.9 67.6 H213.1 Q210.8 67.6 210.8 65.5 Q210.8 63.4 213.1 63.4Z"/>' +
  '<path fill="#f7d27c" d="M243 63.8 H260.9 Q262.6 63.8 262.6 65 Q262.6 66.2 260.9 66.2 H243Z"/>'

// The whole everyday hat, from the block behind the crown to the light on the brim.
const everydayHat = /<path fill="#167078"[^>]*\/><path fill="#e9a94b"[\s\S]*?<path fill="#fff3bd"[^>]*\/>/

export const wearPirateHat = (svg: string) => svg.replace(everydayHat, pirateHat)

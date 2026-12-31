/** Text for every way a run can finish. */
var ENDINGS = {
  won: {
    title: "You escaped",
    lines: ["Trinity is out. Smith is a footnote. The phone is ringing in the real world."],
    tint: "#6dffb0",
    button: "Play again"
  },
  caught: { title: "Caught", lines: ["An agent got you."], tint: "#ff4b3e", button: "Try again" },
  brawl: {
    title: "Knocked out",
    lines: [
      "Agent Smith connected five times. You agreed to the rules.",
      "The Matrix sends its regards — politely, of course."
    ],
    tint: "#ff4b3e",
    button: "Try again"
  },
  animal_secret_cat: {
    secret: 1,
    title: "Animal cruelty",
    lines: [
      "You shot a cat. A BLACK CAT.",
      "The Matrix has reported you to PETA.",
      "That cat had 8 lives left, you monster."
    ],
    tint: "#ffa040",
    button: "I'm sorry"
  },
  animal_secret_rabbit: {
    secret: 1,
    title: "Animal cruelty",
    lines: [
      "You shot the White Rabbit.",
      "Morpheus is VERY disappointed in you.",
      "You were supposed to FOLLOW it, not SHOOT it."
    ],
    tint: "#ffa040",
    button: "I'm sorry"
  },
  booth_abandon: {
    secret: 2,
    title: "Jacked out",
    lines: [
      "You stepped into the booth within 10 seconds and left the simulation early.",
      "Trinity is still in the Matrix. Hope that call was worth it."
    ],
    tint: "#ffa040",
    button: "I'm sorry"
  },
  morpheus_secret: {
    secret: 3,
    title: "Morpheus was watching",
    lines: [
      "Even the Chosen One answers for desecrating Trinity.",
      "Machine-gunned by the mentor. The Architect sends a sympathy card."
    ],
    tint: "#ffa040",
    button: "I'm sorry"
  }
};

var SECRET_HINTS = [
  "Shoot a cat or the white rabbit.",
  "Within 10 seconds of Morpheus leaving, step up to the phone booth.",
  "While Trinity runs for the exit, shoot her, then approach the final exit."
];

export { ENDINGS, SECRET_HINTS };

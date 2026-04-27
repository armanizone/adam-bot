const { Telegraf, Markup } = require("telegraf");
require("dotenv").config();
const http = require("http");

const BOT_TOKEN = process.env.BOT_TOKEN || "YOUR_BOT_TOKEN_HERE";
if (BOT_TOKEN === "YOUR_BOT_TOKEN_HERE") {
  console.error("Please set BOT_TOKEN in .env file");
  process.exit(1);
}

const bot = new Telegraf(BOT_TOKEN);

// Service numbers mapping
const SERVICE_NUMBERS = {
  ambulance: "103",
  police: "102",
  rescuers: "112",
};

const SERVICE_NUMBERS_RU_LATIN = {
  "103": "sto tri",
  "102": "sto dva",
  "112": "sto dvenadcat",
};

// Texts for all languages
const TEXTS = {
  ru: {
    lang_choose: "Выберите язык",
    start_suggest: "Для начала работы введите команду /start",
    help_choose: "Куда нужна помощь?",
    situation: "Опишите ситуацию:",
    address: "Введите адрес:",
    name: "Введите ваше имя:",
    age: "Введите ваш возраст:",
    emergency: ({number, situation, address, name, age}) => `🇷🇺 Русский

Здравствуйте. Я звоню по номеру ${number}.

Ситуация: ${situation}

Адрес: ${address}

Имя: ${name}
Возраст: ${age}

Прошу срочно направить помощь.`,
    feedback: "Помогло ли это связаться со службой?",
    thanks: `Не получилось связаться? Позвоните по резервному номеру: 8 707 788 8677.\n\nТакже вы можете получить дополнительную помощь и информацию о жилье, законах, культуре и студенческой жизни, а также пообщаться с другими студентами и участвовать в мероприятиях - присоединяйтесь к нашему сообществу: https://t.me/adaptationmodule`,
    unknown: {
      text: "Я не понял. Пожалуйста, следуйте инструкциям.",
      button: "Начать заново",
      keyboard: () => Markup.keyboard([["Начать заново"]]).resize()
    }
  },
  en: {
    lang_choose: "Choose language",
    start_suggest: "To begin, please type /start",
    help_choose: "Where do you need help?",
    situation: "Describe the situation:",
    address: "Enter the address:",
    name: "Enter your name:",
    age: "Enter your age:",
    emergency: ({number, numberRuLatin, situation, address, name, age}) => `🇬🇧 English

Zdravstvuyte. Ya zvonyu po nomeru ${numberRuLatin}.

Situation: ${situation}

Address: ${address}

Name: ${name}
Age: ${age}

Pojalyusta, otprav'te pomosh' srochno.`,
    feedback: "Did this help you contact the service?",
    thanks: `Couldn't reach us? Call our backup number: 8 707 788 8677.\n\nYou can also get additional help and information regarding housing, laws, culture, and student life, as well as connect with other students and participate in events—join our community: https://t.me/adaptationmodule`,
    unknown: {
      text: "I didn't understand. Please follow the instructions.",
      button: "Start over",
      keyboard: () => Markup.keyboard([["Start over"]]).resize()
    }
  },
  kz: {
    lang_choose: "Тілді таңдаңыз",
    start_suggest: "Бастау үшін /start пәрменін енгізіңіз",
    help_choose: "Қайда көмек керек?",
    situation: "Жағдайды сипаттаңыз:",
    address: "Мекенжайыңызды енгізіңіз:",
    name: "Атыңызды енгізіңіз:",
    age: "Жасыңызды енгізіңіз:",
    emergency: ({number, situation, address, name, age}) => `🇰🇿 Қазақша

Сәлеметсіз бе. Мен ${number} нөміріне хабарласып тұрмын.

Жағдай: ${situation}

Мекенжай: ${address}

Аты: ${name}
Жасы: ${age}

Шұғыл түрде көмек жіберуіңізді сұраймын.`,
    feedback: "Бұл қызметпен байланысуға көмектесті ме?",
    thanks: `Байланыса алмадыңыз ба? Мына резервтік нөмірге хабарласыңыз: 8 707 788 8677.\n\nСондай-ақ, баспана, заңдар, мәдениет және студенттік өмір туралы қосымша көмек пен ақпарат алып, басқа студенттермен араласа аласыз және іс-шараларға қатыса аласыз — біздің қауымдастыққа қосылыңыз: https://t.me/adaptationmodule`,
    unknown: {
      text: "Мен түсінбедім. Нұсқауларды орындаңыз.",
      button: "Қайта бастау",
      keyboard: () => Markup.keyboard([
        ["Қайта бастау"]
      ]).resize(),
    }
  }
};

// Service names for all languages
const SERVICE_NAMES = {
  ambulance: {
    ru: "🚑 Скорая помощь",
    en: "🚑 Ambulance",
    kz: "🚑 Жедел жәрдем",
  },
  police: {
    ru: "🚓 Полиция",
    en: "🚓 Police",
    kz: "🚓 Полиция",
  },
  rescuers: {
    ru: "🚒 Спасатели",
    en: "🚒 Rescuers",
    kz: "🚒 Құтқарушылар",
  },
};

// User session storage (in production, use Redis or database)
const userSessions = {};

function initSession(userId) {
  if (!userSessions[userId]) {
    userSessions[userId] = {
      language: null,
      service: null,
      situation: null,
      address: null,
      name: null,
      age: null,
      step: "start",
    };
  }
  return userSessions[userId];
}

// Generate emergency text in selected language
function generateEmergencyText(session) {
  const number = SERVICE_NUMBERS[session.service];
  const numberRuLatin = SERVICE_NUMBERS_RU_LATIN[number] || number;
  const { situation, address, name, age } = session;
  return TEXTS[session.language].emergency({number, numberRuLatin, situation, address, name, age});
}

// Language selection keyboard
function getLanguageKeyboard() {
  return Markup.keyboard([["Русский", "English", "Қазақша"]]).resize();
}

// Service selection keyboard
function getServiceKeyboard(language) {
  const lang = language || "ru";
  return Markup.keyboard([
    [SERVICE_NAMES.ambulance[lang], SERVICE_NAMES.police[lang]],
    [SERVICE_NAMES.rescuers[lang]],
  ]).resize();
}

// Feedback keyboard per language
function getFeedbackKeyboard(language) {
  switch(language) {
    case "en": return Markup.keyboard([["Yes", "No"]]).resize();
    case "kz": return Markup.keyboard([["Иә", "Жоқ"]]).resize();
    default: return Markup.keyboard([["Да", "Нет"]]).resize();
  }
}

// Keyboard to suggest /start command, per language
function getStartCommandKeyboard(language) {
  switch(language) {
    case "en": return Markup.keyboard([["/start"]]).resize();
    case "kz": return Markup.keyboard([["/start"]]).resize();
    default: return Markup.keyboard([["/start"]]).resize();
  }
}

// Feedback thank you per language
const feedbackThankYou = {
  ru: TEXTS.ru.thanks,
  en: TEXTS.en.thanks,
  kz: TEXTS.kz.thanks,
};

// All possible service button variants for trigger
const getAllServiceChoices = () => {
  const out = new Set();
  Object.values(SERVICE_NAMES).forEach(service =>
    Object.values(service).forEach(txt => out.add(txt))
  );
  return Array.from(out);
};
// Service text option -> key mapping per language
const getServiceTextToKeyMap = () => {
  return {
    ru: {
      [SERVICE_NAMES.ambulance.ru]: "ambulance",
      [SERVICE_NAMES.police.ru]: "police",
      [SERVICE_NAMES.rescuers.ru]: "rescuers",
    },
    en: {
      [SERVICE_NAMES.ambulance.en]: "ambulance",
      [SERVICE_NAMES.police.en]: "police",
      [SERVICE_NAMES.rescuers.en]: "rescuers",
    },
    kz: {
      [SERVICE_NAMES.ambulance.kz]: "ambulance",
      [SERVICE_NAMES.police.kz]: "police",
      [SERVICE_NAMES.rescuers.kz]: "rescuers",
    }
  };
};

// All languages
const LANG_BUTTONS = {
  ru: "Русский",
  en: "English",
  kz: "Қазақша"
};

// All step prompts per language
const stepPrompts = {
  ru: {
    situation: TEXTS.ru.address,
    address: TEXTS.ru.name,
    name: TEXTS.ru.age,
    age: null,
  },
  en: {
    situation: TEXTS.en.address,
    address: TEXTS.en.name,
    name: TEXTS.en.age,
    age: null,
  },
  kz: {
    situation: TEXTS.kz.address,
    address: TEXTS.kz.name,
    name: TEXTS.kz.age,
    age: null,
  }
};

const servicePrompt = {
  ru: TEXTS.ru.help_choose,
  en: TEXTS.en.help_choose,
  kz: TEXTS.kz.help_choose,
};

const situationPrompt = {
  ru: TEXTS.ru.situation,
  en: TEXTS.en.situation,
  kz: TEXTS.kz.situation,
};

// Feedback options for triggers
const FEEDBACK_OPTIONS = {
  ru: ["Да", "Нет"],
  en: ["Yes", "No"],
  kz: ["Иә", "Жоқ"],
};

const UNKNOWN_BUTTONS = [
  TEXTS.ru.unknown.button,
  TEXTS.en.unknown.button,
  TEXTS.kz.unknown.button,
];

// On any message when user enters bot (before any command), suggest /start command
bot.on("message", async (ctx, next) => {
  const session = userSessions[ctx.from.id];
  let lang = session && session.language || "ru";
  if (!session || session.step === "start") {
    await ctx.reply(
      TEXTS[lang].start_suggest,
      getStartCommandKeyboard(lang)
    );
  }
  return next();
});

// Start command
bot.start((ctx) => {
  const session = initSession(ctx.from.id);
  session.step = "language";
  ctx.reply(
    `${TEXTS.ru.lang_choose}\n${TEXTS.en.lang_choose}\n${TEXTS.kz.lang_choose}`,
    getLanguageKeyboard()
  );
});

// Handle language selection
bot.hears([LANG_BUTTONS.ru, LANG_BUTTONS.en, LANG_BUTTONS.kz], (ctx) => {
  const session = initSession(ctx.from.id);
  if (session.step !== "language") return;

  // Map the button pressed to language code
  const langMap = {
    [LANG_BUTTONS.ru]: "ru",
    [LANG_BUTTONS.en]: "en",
    [LANG_BUTTONS.kz]: "kz",
  };

  session.language = langMap[ctx.message.text];
  session.step = "service";

  ctx.reply(
    servicePrompt[session.language],
    getServiceKeyboard(session.language)
  );
});

// Handle service selection
bot.hears(getAllServiceChoices(), (ctx) => {
  const session = initSession(ctx.from.id);

  if (session.step !== "service") return;

  const lang = session.language || "ru";
  const serviceTextToKey = getServiceTextToKeyMap()[lang];
  const serviceKey = serviceTextToKey[ctx.message.text];

  if (!serviceKey) {
    // fallback: try to find in any lang for resiliency (but should never hit here)
    let foundService = null;
    Object.keys(SERVICE_NAMES).forEach(key => {
      if (
        SERVICE_NAMES[key].ru === ctx.message.text ||
        SERVICE_NAMES[key].en === ctx.message.text ||
        SERVICE_NAMES[key].kz === ctx.message.text
      ) {
        foundService = key;
      }
    });
    if (!foundService) return;
    session.service = foundService;
  } else {
    session.service = serviceKey;
  }
  session.step = "situation";

  ctx.reply(situationPrompt[lang], Markup.removeKeyboard());
});

const ALL_SERVICE_BUTTONS = getAllServiceChoices();
const ALL_BUTTONS = [
  LANG_BUTTONS.ru,
  LANG_BUTTONS.en,
  LANG_BUTTONS.kz,
  ...ALL_SERVICE_BUTTONS,
  ...FEEDBACK_OPTIONS.ru,
  ...FEEDBACK_OPTIONS.en,
  ...FEEDBACK_OPTIONS.kz,
  ...UNKNOWN_BUTTONS,
];

// Unknown text responses per language
const unknownTextResponses = {
  ru: TEXTS.ru.unknown,
  en: TEXTS.en.unknown,
  kz: TEXTS.kz.unknown,
};

// Handle "start over" button in any language
bot.hears(UNKNOWN_BUTTONS, (ctx) => {
  const session = initSession(ctx.from.id);
  session.language = null;
  session.service = null;
  session.situation = null;
  session.address = null;
  session.name = null;
  session.age = null;
  session.step = "language";
  ctx.reply(
    `${TEXTS.ru.lang_choose}\n${TEXTS.en.lang_choose}\n${TEXTS.kz.lang_choose}`,
    getLanguageKeyboard()
  );
});

// Handle feedback reply ("Да", "Нет", etc. for all languages)
bot.hears([...FEEDBACK_OPTIONS.ru, ...FEEDBACK_OPTIONS.en, ...FEEDBACK_OPTIONS.kz], (ctx) => {
  const session = initSession(ctx.from.id);
  if (session.step === "result") {
    const lang = session.language || "ru";
    ctx.reply(
      feedbackThankYou[lang] || feedbackThankYou["ru"],
      getStartCommandKeyboard(lang)
    );
    session.step = "done";
  }
});

// Data collection and unknown/invalid input handler
bot.on("text", (ctx) => {
  const session = initSession(ctx.from.id);
  const text = ctx.message.text;

  // Skip if known button, or command other than /start
  if (
    ALL_BUTTONS.includes(text) ||
    (text.startsWith("/") && text !== "/start")
  ) return;

  let lang = session.language || "ru";
  let prompts = stepPrompts[lang];

  let handled = false;
  switch (session.step) {
    case "situation":
      session.situation = text;
      session.step = "address";
      ctx.reply(prompts.situation);
      handled = true;
      break;
    case "address":
      session.address = text;
      session.step = "name";
      ctx.reply(prompts.address);
      handled = true;
      break;
    case "name":
      session.name = text;
      session.step = "age";
      ctx.reply(prompts.name);
      handled = true;
      break;
    case "age":
      session.age = text;
      session.step = "result";
      const emergencyText = generateEmergencyText(session);
      ctx.reply(emergencyText);
      ctx.reply(
        TEXTS[lang].feedback,
        getFeedbackKeyboard(lang)
      );
      handled = true;
      break;
  }
  if (!handled) {
    const unknown = unknownTextResponses[lang] || unknownTextResponses["ru"];
    ctx.reply(unknown.text, unknown.keyboard());
  }
});

// Error handling
bot.catch((err, ctx) => {
  console.error("Error:", err);
  ctx.reply(
    `${TEXTS.ru.unknown.text}\n${TEXTS.en.unknown.text}\n${TEXTS.kz.unknown.text}`
  );
});

bot
  .launch()
  .then(() => {
    console.log("Bot started successfully!");
  })
  .catch((err) => {
    console.error("Failed to start bot:", err);
    process.exit(1);
  });

// Graceful shutdown
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));


http.createServer((req, res) => {
  res.write("Bot is running");
  res.end();
}).listen(process.env.PORT || 3000);

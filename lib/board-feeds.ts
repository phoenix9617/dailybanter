export interface FeedSeedItem {
  title: string;
  body: string;
  url: string | null;
  imageUrl: string | null;
  tags: string;
}

export const BOARD_RSS_FEEDS: Record<string, string[]> = {
  news: [
    "https://feeds.bbci.co.uk/news/world/rss.xml",
    "https://www.npr.org/rss/rss.php?id=1001",
  ],
  politics: [
    "https://www.npr.org/rss/rss.php?id=1014",
    "https://rss.politico.com/politics-news.xml",
  ],
  business: [
    "https://feeds.bbci.co.uk/news/business/rss.xml",
    "https://www.cnbc.com/id/10001147/device/rss/rss.html",
  ],
  tech: [
    "https://techcrunch.com/feed/",
    "https://www.theverge.com/rss/index.xml",
  ],
  technology: [
    "https://feeds.arstechnica.com/arstechnica/index",
    "https://www.wired.com/feed/rss",
  ],
  sports: [
    "https://www.espn.com/espn/rss/news",
    "https://feeds.bbci.co.uk/sport/rss.xml",
  ],
  design: [
    "https://www.smashingmagazine.com/feed/",
    "https://tympanus.net/codrops/feed/",
  ],
  webdev: [
    "https://dev.to/feed/tag/webdev",
    "https://css-tricks.com/feed/",
  ],
  opensource: [
    "https://dev.to/feed/tag/opensource",
    "https://github.blog/engineering/feed/",
  ],
  saas: [
    "https://www.saastr.com/feed/",
    "https://dev.to/feed/tag/saas",
  ],
  startups: [
    "https://techcrunch.com/category/startups/feed/",
    "https://news.ycombinator.com/rss",
  ],
  indiehackers: [
    "https://dev.to/feed/tag/indiehacker",
    "https://www.freecodecamp.org/news/rss/",
  ],
  sideproject: [
    "https://dev.to/feed/tag/sideproject",
    "https://news.ycombinator.com/rss",
  ],
  entrepreneur: [
    "https://www.entrepreneur.com/latest.rss",
    "https://inc.com/rss/",
  ],
  entrepreneurridealong: [
    "https://dev.to/feed/tag/buildinpublic",
    "https://www.entrepreneur.com/latest.rss",
  ],
  internet: [
    "https://www.eff.org/rss/updates.xml",
    "https://feeds.arstechnica.com/arstechnica/technology-lab",
  ],
  internetapps: [
    "https://lifehacker.com/feed/rss",
    "https://dev.to/feed/tag/productivity",
  ],
  internetculture: [
    "https://www.theverge.com/rss/culture/index.xml",
    "https://mashable.com/feeds/rss/all",
  ],
  internetisbeautiful: [
    "https://www.atlasobscura.com/feeds/latest",
    "https://kottke.org/feed/json",
  ],
  smallweb: [
    "https://kottke.org/feed/json",
    "https://www.eff.org/rss/updates.xml",
  ],
  socialmedia: [
    "https://www.socialmediatoday.com/feeds/news/",
    "https://www.niemanlab.org/feed/",
  ],
  todayilearned: [
    "https://www.smithsonianmag.com/rss/latest_articles/",
    "https://www.nasa.gov/rss/dyn/breaking_news.rss",
  ],
  damnthatsinteresting: [
    "https://www.atlasobscura.com/feeds/latest",
    "https://www.smithsonianmag.com/rss/smart-news/",
  ],
  interestingasfuck: [
    "https://www.sciencedaily.com/rss/top/science.xml",
    "https://www.nasa.gov/rss/dyn/breaking_news.rss",
  ],
  mildlyinteresting: [
    "https://www.atlasobscura.com/feeds/latest",
    "https://www.mentalfloss.com/feed",
  ],
  outoftheloop: [
    "https://www.vox.com/rss/index.xml",
    "https://www.npr.org/rss/rss.php?id=1001",
  ],
};

export const BOARD_PROMPTS: Record<string, Array<{ title: string; body: string }>> = {
  advice: [
    { title: "What is one small daily habit that noticeably improved your focus?", body: "Looking for practical routines that actually stuck after the first week." },
    { title: "How do you decide when to push through a hard project vs. pivot away?", body: "Curious what signals or deadlines people use so they don't quit too early or sink months into a dead end." },
    { title: "What advice would you give someone starting over in a new city?", body: "From building a social circle to finding good local spots, what helped most?" },
  ],
  alphaandbetausers: [
    { title: "What makes you stick with a beta product after the first 5 minutes?", body: "Builders: what onboarding or feedback loops actually get early testers to come back?" },
    { title: "What is the biggest turnoff when testing an early-stage web or mobile app?", body: "Forced signups, missing dark mode, unclear pricing—what makes you close the tab immediately?" },
    { title: "Share what you're testing this week and what kind of feedback you need", body: "Drop the core workflow you want stress-tested and what breaks most often." },
  ],
  amitheasshole: [
    { title: "WIBTA if I stopped covering for a coworker who is always 20 minutes late?", body: "We work a shared front desk and I've been quietly logging in early for months so our manager doesn't notice." },
    { title: "AITA for telling my friend I won't help them move unless everything is packed first?", body: "Last time I showed up at 9 AM and spent four hours putting dishes into boxes before lifting a single piece of furniture." },
    { title: "AITA for refusing to split a group dinner bill evenly when I only ordered water and a side?", body: "Several people ordered multiple cocktails and steaks, then suggested splitting 6 ways to keep it simple." },
  ],
  ask: [
    { title: "What skill looks intimidating from the outside but is surprisingly learnable in a weekend?", body: "Could be cooking, a software tool, basic car maintenance, or anything else." },
    { title: "What is a movie, book, or game you wish you could experience for the first time again?", body: "No major spoilers—just what made that first run unforgettable." },
    { title: "What commonplace thing today will people 50 years from now find completely bizarre?", body: "Everyday habits, apps, commutes, or workplace norms are all fair game." },
  ],
  askmen: [
    { title: "Men of DailyBanter: what is a compliment you received years ago that you still remember?", body: "Sometimes a single offhand remark sticks for a decade." },
    { title: "What hobby helped you make genuine friends as an adult?", body: "Sports leagues, makerspaces, board game nights—what actually worked?" },
    { title: "What is something you stopped caring about once you hit your late 20s or 30s?", body: "Trends, social pressure, possessions—what turned out not to matter?" },
  ],
  askmenover30: [
    { title: "What health or fitness adjustment after 30 gave you the biggest return on effort?", body: "Sleep schedule, mobility work, cutting back on something—what made the clearest difference?" },
    { title: "How did your definition of career success change between 25 and 35?", body: "Title, autonomy, flexibility, compensation—what moved up or down your list?" },
    { title: "What financial mistake in your 20s taught you the most useful lesson?", body: "Looking back, what rule of thumb do you live by now?" },
  ],
  askwomen: [
    { title: "Women of DailyBanter: what small everyday upgrade feels like pure luxury?", body: "Could be a $15 item, a morning ritual, or a boundary you set." },
    { title: "What is the best piece of practical advice another woman has ever given you?", body: "Career, friendships, personal confidence, or life logistics." },
    { title: "What hobby or creative outlet do you do purely for fun with zero pressure to monetize?", body: "Especially interested in low-screen ways to unwind." },
  ],
  askwomenover30: [
    { title: "What friendship green flags do you look for in your 30s and beyond?", body: "Maintaining close friendships gets harder with busy schedules—what makes the strongest ones last?" },
    { title: "What is something you finally gave yourself permission to stop doing after 30?", body: "People-pleasing, over-explaining, keeping uncomfortable clothes—what went out the window?" },
    { title: "How has your approach to stress and burnout evolved over the past decade?", body: "What early warning signs do you catch now that you used to ignore?" },
  ],
  casualconversation: [
    { title: "What is a small win from your week that doesn't feel big enough to brag about elsewhere?", body: "Finished a nagging errand, cooked a great meal, fixed a stubborn bug—share it here." },
    { title: "What is your go-to comfort meal when you don't feel like spending an hour in the kitchen?", body: "Looking for quick 10-to-15-minute ideas." },
    { title: "How is your weekend shaping up so far?", body: "Chilling at home, tackling a side project, or getting outdoors?" },
  ],
  casualuk: [
    { title: "What is the undisputed king of British biscuits for dunking in tea?", body: "Hobnobs, Digestives, Custard Creams, or Rich Tea—defend your choice." },
    { title: "What is the most British reaction to mild inconvenience you've witnessed lately?", body: "Quiet tutting in a queue, apologising when someone bumps into you, or praising decent weather." },
    { title: "Best regional snack or bakery item that deserves way more recognition?", body: "From Cornish pasties to Scotch pies and Eccles cakes." },
  ],
  confession: [
    { title: "I actually prefer working late at night when the entire internet feels quiet", body: "Zero notifications, no meetings, and it feels like I have the world to myself for a few hours." },
    { title: "I keep a folder of half-finished side projects I still tell myself I'll launch someday", body: "Starting something new gives me a rush that polishing the last 10% never quite matches." },
    { title: "I have no idea what half the acronyms in my industry mean and at this point I just nod", body: "Somehow I still get all my work done without ever asking." },
  ],
  discussion: [
    { title: "Has algorithmic social media made discovering genuinely niche communities harder or easier?", body: "Older forums forced you to browse by topic; modern feeds optimize for outrage or broad appeal." },
    { title: "What makes a small online community stay civil without heavy-handed moderation?", body: "Interested in design choices, community norms, and incentives that encourage good threads." },
    { title: "Do you think remote and async work improved deep focus or just stretched the workday?", body: "Curious how people draw hard lines between work hours and off hours." },
  ],
  doesanybodyelse: [
    { title: "DAE rehearse an entire conversation in their head before making a routine phone call?", body: "Even for something as simple as scheduling an appointment." },
    { title: "DAE open a browser tab to look up one specific thing and completely forget what it was?", body: "Muscle memory opens a familiar site before the original thought even finishes." },
    { title: "DAE save the best bite of a meal for last every single time?", body: "It feels like a tiny ceremony at the end of dinner." },
  ],
  funny: [
    { title: "What is the funniest autocorrect fail you've accidentally sent to the wrong person?", body: "Bonus points if it went to a boss, client, or family group chat." },
    { title: "What is a childhood misconception you believed way longer than you care to admit?", body: "Kids' logic can be remarkably confident and completely wrong." },
    { title: "What is the most overly dramatic thing your pet does on a daily basis?", body: "Acting like an empty food bowl at 4:58 PM is a Victorian tragedy." },
  ],
  imadethis: [
    { title: "Show & Tell: Share something you built, designed, or shipped recently", body: "Link or describe what it does, what stack/tools you used, and one thing you learned building it." },
    { title: "What was the hardest part of taking your latest project from idea to live URL?", body: "Deployment, design polish, database modeling, or getting the first real user?" },
    { title: "Post a before-and-after of a UI or workflow you recently refactored", body: "Always fun seeing how clean layouts evolve from rough prototypes." },
  ],
  lifeadvice: [
    { title: "How do you rebuild momentum when you feel stuck in a rut for months?", body: "Looking for realistic first steps when big life changes aren't immediately possible." },
    { title: "What is the best way to negotiate salary or freelance rates without underselling yourself?", body: "Specific phrasing or framing that worked well for you." },
    { title: "How do you balance saving aggressively with actually enjoying your 20s and 30s?", body: "Curious how people budget for guilt-free fun." },
  ],
  memes: [
    { title: "What classic internet meme format never gets old no matter how many times it's remixed?", body: "Some templates age like fine wine while others vanish in 48 hours." },
    { title: "Describe your current week using only a famous meme caption", body: "Keep it short and accurate." },
    { title: "What niche hobby or developer meme hits way too close to home?", body: "The classic 'works on my machine' or 'quick 5-minute fix' energy." },
  ],
  nocontext: [
    { title: "\"Please stop rebooting the toaster, it's already paired to the living room.\"", body: "Overheard without any further explanation." },
    { title: "\"I brought three spatulas just in case the first two betray me.\"", body: "Heard in the kitchen right before dinner prep." },
    { title: "\"Do not ask why the spreadsheet has a tab called 'emergency geese'.\"", body: "Zero follow-up questions allowed." },
  ],
  nostupidquestions: [
    { title: "Why do websites still ask you to type your password twice when password managers exist?", body: "Is it purely legacy UX or is there still a real security/usability reason?" },
    { title: "How do weather apps calculate 'Feels Like' temperature differently from the actual temperature?", body: "Is it strictly humidity and wind chill, or do different providers use different formulas?" },
    { title: "Why does time seem to pass faster each year as you get older?", body: "Is there a psychological or neurological explanation for why summers felt endless as a kid?" },
  ],
  onlinecommunities: [
    { title: "What features actually help a brand-new forum get its first 50 active commenters?", body: "Seeded threads, fast page loads, clear categories, or pseudonymous posting?" },
    { title: "Why do smaller topic-focused boards often produce better discussions than massive feeds?", body: "When everyone sees the same front page, conversations feel much more coherent." },
    { title: "What is your favorite old-school forum feature that modern social platforms abandoned?", body: "Chronological threads, transparent voting, custom flairs, or thread locking?" },
  ],
  "open-floor": [
    { title: "Open Floor: What are you currently obsessed with learning or building?", body: "Drop whatever rabbit hole you've been exploring this week." },
    { title: "What is an underrated tool, website, or utility you use almost every day?", body: "Share something genuinely useful that more people should know about." },
    { title: "Unpopular or niche take of the day—what hill are you willing to stand on?", body: "Keep it fun and defend your reasoning." },
  ],
  randomthoughts: [
    { title: "Every book you read is just a remix of the same 26 letters arranged in a different order", body: "And somehow a slightly different sequence can make you laugh or stay up until 2 AM." },
    { title: "Your stomach thinks all potatoes are mashed", body: "Think about it for five seconds and try to disprove it." },
    { title: "The person who invented the snooze button basically invented 9 more minutes of anxiety", body: "Yet we still press it three times every morning." },
  ],
  self: [
    { title: "Note to self: shipping an imperfect v1 beats endlessly polishing something nobody sees", body: "Every project that actually went anywhere started out rougher than I wanted." },
    { title: "Taking 30 minutes away from screens before bed has quietly fixed my mornings", body: "Simple change, surprisingly noticeable difference after a week." },
    { title: "Learning to enjoy quiet progress without needing constant external validation", body: "Consistency compounds even when nobody is clapping yet." },
  ],
  seriousconversation: [
    { title: "How do you stay informed about world events without letting constant news cycles drain your mental health?", body: "Looking for balanced habits around news consumption." },
    { title: "What value or principle have you held onto even when it cost you convenience?", body: "Curious what principles people refuse to compromise on." },
    { title: "Do you think modern technology brings families closer together or makes presence more fragmented?", body: "Interested in nuanced perspectives from different stages of life." },
  ],
  tooafraidtoask: [
    { title: "How are people actually networking at conferences without it feeling painfully transactional?", body: "Always feels awkward walking up to strangers with a rehearsed pitch." },
    { title: "At what point in adult life are you supposed to feel like you actually know what you're doing?", body: "Everyone looks confident on the outside, yet most people admit they're figuring it out as they go." },
    { title: "How do people keep their homes looking guest-ready every day while working full time?", body: "Is there a 15-minute daily reset routine I'm missing?" },
  ],
  trueoffmychest: [
    { title: "Sometimes I miss when the internet felt like a collection of weird personal sites instead of 4 giant apps", body: "There was something special about stumbling onto a niche hobby board built by one person." },
    { title: "Saying 'no' to extra commitments this month felt uncomfortable at first, and now I feel 10x lighter", body: "Protecting free time is harder than it sounds." },
    { title: "It is exhausting pretending every hobby needs to become a side hustle", body: "Sometimes it's nice to just make something badly and enjoy the process." },
  ],
  unexpected: [
    { title: "What is the most unexpected career or life pivot you've seen someone pull off?", body: "Stories where someone switched paths completely and thrived." },
    { title: "What movie or show had a twist you genuinely didn't see coming?", body: "Use spoiler warnings if naming major endings!" },
    { title: "Tell a short true story where a minor inconvenience accidentally saved your day", body: "Missed train, wrong turn, delayed flight—that led to something great." },
  ],
  unpopularopinion: [
    { title: "Dark mode should be the default on every website, not hidden behind a tiny toggle", body: "Bright white backgrounds at 10 PM should be optional, not mandatory." },
    { title: "Short, focused web apps that do one job well beat bloated all-in-one platforms", body: "Speed and clarity win every time." },
    { title: "Voice notes longer than 30 seconds should just be a phone call or a text message", body: "Having to pause music and hold your phone to your ear to hear 'yeah sounds good' is wild." },
  ],
};

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchRssFeedItems(feedUrl: string, tag: string): Promise<FeedSeedItem[]> {
  try {
    const res = await fetch(feedUrl, {
      headers: { "User-Agent": "DailyBanterBot/1.0 (+https://dailybanter.site)" },
      cache: "no-store",
    });
    if (!res.ok) return [];

    const contentType = res.headers.get("content-type") || "";
    const raw = await res.text();

    if (contentType.includes("json") || raw.trim().startsWith("{")) {
      const json = JSON.parse(raw);
      const items = Array.isArray(json?.items) ? json.items : [];
      return items.slice(0, 8).map((it: any) => {
        const title = decodeXmlEntities(String(it.title || "")).slice(0, 220);
        const url = typeof it.url === "string" ? it.url.trim() : null;
        const summary = decodeXmlEntities(String(it.summary || it.content_text || "")).slice(0, 420);
        return {
          title,
          body: summary ? `${summary}\n\n${url ? `Read more: ${url}` : ""}`.trim() : url || "",
          url,
          imageUrl: typeof it.image === "string" ? it.image : null,
          tags: tag,
        };
      }).filter((x: FeedSeedItem) => Boolean(x.title));
    }

    const blocks = raw.match(/<(item|entry)\b[\s\S]*?<\/(item|entry)>/gi) || [];
    const results: FeedSeedItem[] = [];

    for (const block of blocks.slice(0, 8)) {
      const titleMatch = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
      const linkMatch =
        block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i) ||
        block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
      const descMatch =
        block.match(/<description\b[^>]*>([\s\S]*?)<\/description>/i) ||
        block.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/i);
      const imgMatch =
        block.match(/<media:content\b[^>]*url=["']([^"']+)["']/i) ||
        block.match(/<enclosure\b[^>]*url=["']([^"']+)["'][^>]*type=["']image\//i);

      const title = decodeXmlEntities(titleMatch?.[1] || "").slice(0, 220);
      const url = decodeXmlEntities(linkMatch?.[1] || "");
      const desc = decodeXmlEntities(descMatch?.[1] || "").slice(0, 420);
      const safeUrl = /^https?:\/\//i.test(url) ? url : null;
      const safeImg = imgMatch?.[1] && /^https?:\/\//i.test(imgMatch[1]) ? imgMatch[1] : null;

      if (!title) continue;

      results.push({
        title,
        body: [desc, safeUrl ? `Source link: ${safeUrl}` : ""].filter(Boolean).join("\n\n"),
        url: safeUrl,
        imageUrl: safeImg,
        tags: tag,
      });
    }

    return results;
  } catch {
    return [];
  }
}

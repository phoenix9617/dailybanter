import { PrismaClient } from "@prisma/client";
import crypto from "node:crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

interface CommunitySeed {
  sourceName: string;
  slug: string;
  category: string;
  description: string;
  starterTitle: string;
  starterBody: string;
  flair: string;
  tags: string;
}

const rawCommunities: Array<{
  sourceName: string;
  category: string;
  description: string;
  starterTitle: string;
  starterBody: string;
  flair: string;
  tags: string;
}> = [
  // 1. General communities and discussions
  {
    sourceName: "r/AskReddit",
    category: "General communities and discussions",
    description: "Open-ended questions, stories, and community-wide threads.",
    starterTitle: "What is a question you never get tired of hearing people answer?",
    starterBody: "Drop your favorite open-ended prompt—big or small—and see where the thread goes.",
    flair: "Question",
    tags: "general,discussion",
  },
  {
    sourceName: "r/CasualConversation",
    category: "General communities and discussions",
    description: "Low-stakes daily chat, small wins, and friendly banter.",
    starterTitle: "How has your week been going outside of work or school?",
    starterBody: "No heavy debate needed—what's been on your mind lately?",
    flair: "Casual",
    tags: "general",
  },
  {
    sourceName: "r/Discussion",
    category: "General communities and discussions",
    description: "Thoughtful threads on everyday ideas, habits, and culture.",
    starterTitle: "What habit changed your day-to-day routine more than you expected?",
    starterBody: "Share what you started doing and why it stuck.",
    flair: "Discussion",
    tags: "general,discussion",
  },
  {
    sourceName: "r/TooAfraidToAsk",
    category: "General communities and discussions",
    description: "Candid questions people sometimes hesitate to ask out loud.",
    starterTitle: "What is something seemingly basic that took you way too long to learn?",
    starterBody: "Ask openly without judgment.",
    flair: "Candid",
    tags: "general,question",
  },
  {
    sourceName: "r/NoStupidQuestions",
    category: "General communities and discussions",
    description: "Straightforward answers to everyday curiosity questions.",
    starterTitle: "Ask a straightforward question you've been wondering about lately",
    starterBody: "No question is too simple—reply with yours or answer someone else's.",
    flair: "Q&A",
    tags: "general,question",
  },
  {
    sourceName: "r/SeriousConversation",
    category: "General communities and discussions",
    description: "Deeper, more reflective threads on life, values, and decisions.",
    starterTitle: "How do you decide when to stick with a hard path vs. pivot?",
    starterBody: "Curious how others weigh patience against sunk cost.",
    flair: "Serious",
    tags: "general,discussion",
  },
  {
    sourceName: "r/RandomThoughts",
    category: "General communities and discussions",
    description: "Shower thoughts, random observations, and fleeting ideas.",
    starterTitle: "What random thought popped into your head today?",
    starterBody: "Post your stray observations, odd comparisons, or late-night thoughts.",
    flair: "Random",
    tags: "general",
  },
  {
    sourceName: "r/UnpopularOpinion",
    category: "General communities and discussions",
    description: "Contrarian viewpoints and honest disagreements.",
    starterTitle: "What is an opinion you hold that most people around you disagree with?",
    starterBody: "State your case clearly and keep replies focused on the idea.",
    flair: "Unpopular",
    tags: "unpopular,general",
  },
  {
    sourceName: "r/DoesAnybodyElse",
    category: "General communities and discussions",
    description: "Checking if niche habits or quirks happen to anyone else.",
    starterTitle: "Does anybody else notice patterns or quirks nobody else mentions?",
    starterBody: "Share the specific habit or observation and see who else relates.",
    flair: "DAE",
    tags: "general",
  },
  {
    sourceName: "r/Ask",
    category: "General communities and discussions",
    description: "Broad community Q&A across topics and perspectives.",
    starterTitle: "What's one skill you wish more people practiced?",
    starterBody: "Add your answer or post a new question in the comments.",
    flair: "Ask",
    tags: "general,question",
  },

  // 2. Internet communities and social platforms
  {
    sourceName: "r/InternetIsBeautiful",
    category: "Internet communities and social platforms",
    description: "Clever, calming, or creative corners and tools on the web.",
    starterTitle: "What website or small web tool feels like a hidden gem?",
    starterBody: "Share sites with great craft, utility, or atmosphere.",
    flair: "Web Gem",
    tags: "tech,internet",
  },
  {
    sourceName: "r/InternetCulture",
    category: "Internet communities and social platforms",
    description: "Memes, online trends, creator dynamics, and digital culture.",
    starterTitle: "How has online community culture shifted over the last few years?",
    starterBody: "Compare older forums, feeds, and creator spaces.",
    flair: "Culture",
    tags: "internet,general",
  },
  {
    sourceName: "r/OnlineCommunities",
    category: "Internet communities and social platforms",
    description: "How forums, group chats, and digital spaces grow and stay healthy.",
    starterTitle: "What makes a small-to-medium online community actually feel welcoming?",
    starterBody: "Talk moderation style, norms, culture, and signal-to-noise ratio.",
    flair: "Communities",
    tags: "internet,tech",
  },
  {
    sourceName: "r/socialmedia",
    category: "Internet communities and social platforms",
    description: "Feeds, algorithms, distribution, and social platform changes.",
    starterTitle: "Algorithmic feeds vs. chronological or topic feeds: what do you prefer?",
    starterBody: "Share where discovery works well and where feeds get exhausting.",
    flair: "Social",
    tags: "internet,tech",
  },
  {
    sourceName: "r/technology",
    category: "Internet communities and social platforms",
    description: "Computing, AI, hardware, privacy, and tech industry news.",
    starterTitle: "Which tech shift matters most right now—and which is overhyped?",
    starterBody: "Break down what is actually changing workflows vs. noise.",
    flair: "Tech",
    tags: "tech",
  },
  {
    sourceName: "r/webdev",
    category: "Internet communities and social platforms",
    description: "Frontend, backend, databases, deployment, and web engineering.",
    starterTitle: "What's your current go-to stack for shipping fast web apps?",
    starterBody: "Share frameworks, databases, hosting setups, and lessons learned.",
    flair: "WebDev",
    tags: "tech,webdev",
  },
  {
    sourceName: "r/SideProject",
    category: "Internet communities and social platforms",
    description: "Weekend builds, experiments, and projects outside the day job.",
    starterTitle: "What side project are you building or shipping right now?",
    starterBody: "Drop what you're making, your stack, and what you need feedback on.",
    flair: "Build Log",
    tags: "tech,sideproject",
  },
  {
    sourceName: "r/IMadeThis",
    category: "Internet communities and social platforms",
    description: "Showcasing original things you built, wrote, designed, or coded.",
    starterTitle: "Show what you recently made—app, art, tool, or write-up",
    starterBody: "Share what you built and how it came together.",
    flair: "Showcase",
    tags: "tech,creative",
  },
  {
    sourceName: "r/alphaandbetausers",
    category: "Internet communities and social platforms",
    description: "Early prototypes, alpha/beta testing, and constructive product feedback.",
    starterTitle: "Looking for early testers? Share your alpha or beta build here",
    starterBody: "Post what stage your build is in and what kind of feedback helps most.",
    flair: "Beta",
    tags: "tech,startups",
  },
  {
    sourceName: "r/Internet",
    category: "Internet communities and social platforms",
    description: "Broad discussions about the open web, connectivity, and digital life.",
    starterTitle: "What is your earliest memorable experience on the internet?",
    starterBody: "Share old forums, early websites, or how you first got online.",
    flair: "Web",
    tags: "internet,general",
  },

  // 3. Entertainment and interesting content
  {
    sourceName: "r/funny",
    category: "Entertainment and interesting content",
    description: "Lighthearted humor, witty stories, and comic relief.",
    starterTitle: "What's the funniest misunderstanding or everyday mishap you've seen?",
    starterBody: "Keep it lighthearted and share a quick story or one-liner.",
    flair: "Humor",
    tags: "general,satire",
  },
  {
    sourceName: "r/memes",
    category: "Entertainment and interesting content",
    description: "Meme formats, relatable tropes, and internet jokes.",
    starterTitle: "What meme format or running joke still gets a laugh out of you?",
    starterBody: "Drop your favorite formats or relatable tropes.",
    flair: "Meme",
    tags: "general,satire",
  },
  {
    sourceName: "r/interestingasfuck",
    category: "Entertainment and interesting content",
    description: "Fascinating facts, engineering feats, and mind-bending topics.",
    starterTitle: "What's a real-world fact or phenomenon that sounds fake at first?",
    starterBody: "Share something genuinely surprising with a quick explanation.",
    flair: "TIL / IAF",
    tags: "general,interesting",
  },
  {
    sourceName: "r/todayilearned",
    category: "Entertainment and interesting content",
    description: "Historical trivia, science notes, and things learned today.",
    starterTitle: "Today I learned: what interesting piece of history or trivia did you find?",
    starterBody: "Share what you came across and why it stood out.",
    flair: "TIL",
    tags: "general,interesting",
  },
  {
    sourceName: "r/NoContext",
    category: "Entertainment and interesting content",
    description: "Out-of-context quotes and funny moments that make more sense in thread.",
    starterTitle: "Drop a quote or line that sounds wild completely out of context",
    starterBody: "Add the backstory in a reply if someone asks.",
    flair: "No Context",
    tags: "general,satire",
  },
  {
    sourceName: "r/Damnthatsinteresting",
    category: "Entertainment and interesting content",
    description: "Clever designs, odd history, and captivating details.",
    starterTitle: "What piece of clever design or history caught your eye recently?",
    starterBody: "Share how it works or why it's notable.",
    flair: "Interesting",
    tags: "general,interesting",
  },
  {
    sourceName: "r/Unexpected",
    category: "Entertainment and interesting content",
    description: "Plot twists, surprising turns, and unexpected outcomes.",
    starterTitle: "What story or situation took the sharpest unexpected turn for you?",
    starterBody: "Tell us what you expected vs. what actually happened.",
    flair: "Twist",
    tags: "general",
  },
  {
    sourceName: "r/AskMen",
    category: "Entertainment and interesting content",
    description: "Questions and perspectives from men across life stages.",
    starterTitle: "What advice would you give your younger self in your 20s?",
    starterBody: "Open discussion on life lessons, career, and personal growth.",
    flair: "Discussion",
    tags: "general,advice",
  },
  {
    sourceName: "r/AskWomen",
    category: "Entertainment and interesting content",
    description: "Questions and perspectives from women across life stages.",
    starterTitle: "What boundary or habit improved your peace of mind the most?",
    starterBody: "Share perspectives and experiences across topics.",
    flair: "Discussion",
    tags: "general,advice",
  },
  {
    sourceName: "r/OutOfTheLoop",
    category: "Entertainment and interesting content",
    description: "Catching up on viral stories, dramas, or references you missed.",
    starterTitle: "Out of the loop on a story or trend? Ask here for a catch-up",
    starterBody: "Ask what happened and let others give the plain-English summary.",
    flair: "OOTL",
    tags: "general,news",
  },

  // 4. Technology, startups and website discovery
  {
    sourceName: "r/startups",
    category: "Technology, startups and website discovery",
    description: "Early-stage companies, validation, product-market fit, and execution.",
    starterTitle: "How do you validate a startup idea before spending months building it?",
    starterBody: "Share what actually worked for getting real signal early.",
    flair: "Startups",
    tags: "tech,startups",
  },
  {
    sourceName: "r/Entrepreneur",
    category: "Technology, startups and website discovery",
    description: "Business building, operations, pricing, sales, and lessons learned.",
    starterTitle: "What was your hardest early lesson running a business or project?",
    starterBody: "Be candid about mistakes, bottlenecks, and fixes.",
    flair: "Business",
    tags: "startups,general",
  },
  {
    sourceName: "r/EntrepreneurRideAlong",
    category: "Technology, startups and website discovery",
    description: "Step-by-step build logs, case studies, and real numbers.",
    starterTitle: "Share a raw ride-along update: wins, roadblocks, and next steps",
    starterBody: "Documenting the journey helps others spot pitfalls early.",
    flair: "Ride-Along",
    tags: "startups,tech",
  },
  {
    sourceName: "r/SaaS",
    category: "Technology, startups and website discovery",
    description: "Software-as-a-service positioning, onboarding, retention, and pricing.",
    starterTitle: "What's the biggest friction point in SaaS onboarding and activation?",
    starterBody: "Discuss trial-to-paid conversion, pricing tiers, and churn.",
    flair: "SaaS",
    tags: "tech,startups",
  },
  {
    sourceName: "r/indiehackers",
    category: "Technology, startups and website discovery",
    description: "Bootstrapped builders, solo founders, and lean profitable products.",
    starterTitle: "Bootstrapped vs. raising capital: where does a solo builder have the edge?",
    starterBody: "Talk speed, ownership, distribution, and sustainability.",
    flair: "Indie",
    tags: "startups,tech",
  },
  {
    sourceName: "r/InternetApps",
    category: "Technology, startups and website discovery",
    description: "Web apps, browser utilities, extensions, and cloud tools.",
    starterTitle: "What web app or browser extension do you use almost every single day?",
    starterBody: "Recommend practical apps that solve real workflows.",
    flair: "Apps",
    tags: "tech,webdev",
  },
  {
    sourceName: "r/SmallWeb",
    category: "Technology, startups and website discovery",
    description: "Personal sites, indie blogs, feeds, and human-scale web spaces.",
    starterTitle: "How do you keep a personal website or small web project alive long-term?",
    starterBody: "Share ideas on personal domains, RSS, and low-maintenance hosting.",
    flair: "Small Web",
    tags: "tech,internet",
  },
  {
    sourceName: "r/opensource",
    category: "Technology, startups and website discovery",
    description: "Open-source software, licensing, maintainers, and community code.",
    starterTitle: "What open-source project or library has saved you the most time?",
    starterBody: "Highlight tools, maintainer experiences, or open-source workflows.",
    flair: "OSS",
    tags: "tech,webdev",
  },
  {
    sourceName: "r/Design",
    category: "Technology, startups and website discovery",
    description: "UI/UX, typography, color systems, layout craft, and visual design.",
    starterTitle: "What separates clean, readable dark UI from cluttered dark UI?",
    starterBody: "Discuss contrast, spacing, hierarchy, and accent restraint.",
    flair: "Design",
    tags: "tech,design",
  },

  // 5. Communities with broad audiences
  {
    sourceName: "r/AskMenOver30",
    category: "Communities with broad audiences",
    description: "Career, health, relationships, and perspective after 30.",
    starterTitle: "What shifts in mindset after 30 surprised you the most?",
    starterBody: "Share practical takeaways on priorities, energy, and perspective.",
    flair: "30+",
    tags: "general,advice",
  },
  {
    sourceName: "r/AskWomenOver30",
    category: "Communities with broad audiences",
    description: "Life, career, boundaries, and perspective after 30.",
    starterTitle: "What gets noticeably easier after 30—and what takes more intention?",
    starterBody: "Open thread for lived experience and candid advice.",
    flair: "30+",
    tags: "general,advice",
  },
  {
    sourceName: "r/LifeAdvice",
    category: "Communities with broad audiences",
    description: "Practical life decisions, career crossroads, and personal dilemmas.",
    starterTitle: "Facing a life or career crossroads? Share the context and options",
    starterBody: "Community members can offer grounded outside perspectives.",
    flair: "Advice",
    tags: "general,advice",
  },
  {
    sourceName: "r/self",
    category: "Communities with broad audiences",
    description: "Personal reflections, journals, and honest self-check-ins.",
    starterTitle: "How are you holding up right now—what's going well or feeling heavy?",
    starterBody: "A straightforward space to share personal updates.",
    flair: "Personal",
    tags: "general",
  },
  {
    sourceName: "r/TrueOffMyChest",
    category: "Communities with broad audiences",
    description: "Getting candid thoughts or frustrations off your chest.",
    starterTitle: "What's something you've been holding in that you just want to say out loud?",
    starterBody: "Share your thoughts openly and keep replies constructive.",
    flair: "Off My Chest",
    tags: "general",
  },
  {
    sourceName: "r/confession",
    category: "Communities with broad audiences",
    description: "Honest confessions, regrets, and unspoken truths.",
    starterTitle: "What is a confession you haven't shared with people in your daily life?",
    starterBody: "Post candidly—keep discussion respectful.",
    flair: "Confession",
    tags: "general",
  },
  {
    sourceName: "r/AmItheAsshole",
    category: "Communities with broad audiences",
    description: "Everyday interpersonal conflicts and fairness judgment calls.",
    starterTitle: "Everyday conflict check: how do you handle boundaries with friends or family?",
    starterBody: "Share a situation or how you approach tough interpersonal calls.",
    flair: "Judgment",
    tags: "general,discussion",
  },
  {
    sourceName: "r/Advice",
    category: "Communities with broad audiences",
    description: "Actionable tips and outside perspectives on daily problems.",
    starterTitle: "What's the best piece of practical advice you've ever received?",
    starterBody: "Share advice that proved useful in real life.",
    flair: "Tips",
    tags: "general,advice",
  },
  {
    sourceName: "r/mildlyinteresting",
    category: "Communities with broad audiences",
    description: "Small, everyday oddities that are mildly interesting rather than dramatic.",
    starterTitle: "What is something mildly interesting you noticed in everyday life?",
    starterBody: "Small details, coincidences, or odd sights belong right here.",
    flair: "Mildly",
    tags: "general,interesting",
  },
  {
    sourceName: "r/CasualUK",
    category: "Communities with broad audiences",
    description: "Dry humor, tea/pub chat, weather talk, and everyday banters.",
    starterTitle: "Tea, coffee, or something else to kick off the day—and what's the weather doing?",
    starterBody: "Classic low-stakes banter thread.",
    flair: "Banter",
    tags: "general,satire",
  },
];

function toBoardSlug(sourceName: string): string {
  return sourceName
    .replace(/^r\//i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
}

async function main() {
  const hostUser = await prisma.user.upsert({
    where: { username: "banter_host" },
    update: {},
    create: {
      username: "banter_host",
      flair: "Host",
      passwordHash: hashPassword(crypto.randomBytes(24).toString("hex")),
    },
  });

  const seenSlugs = new Set<string>();
  const seededBoards: CommunitySeed[] = [];

  for (const item of rawCommunities) {
    const slug = toBoardSlug(item.sourceName);
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    seededBoards.push({ ...item, slug });
  }

  let boardCount = 0;
  let postCount = 0;

  for (const b of seededBoards) {
    const board = await prisma.board.upsert({
      where: { slug: b.slug },
      update: {
        name: `b/${b.slug}`,
        description: `${b.description} (${b.category})`,
      },
      create: {
        slug: b.slug,
        name: `b/${b.slug}`,
        description: `${b.description} (${b.category})`,
      },
    });
    boardCount++;

    const existingPost = await prisma.post.findFirst({
      where: {
        boardId: board.id,
        title: b.starterTitle,
      },
    });

    if (!existingPost) {
      await prisma.post.create({
        data: {
          title: b.starterTitle,
          body: `${b.starterBody}\n\n*Category: **${b.category}** • Inspired by ${b.sourceName}*`,
tags: b.tags,
          boardId: board.id,
          authorId: hostUser.id,
          votes: {
            create: { userId: hostUser.id, value: 1 },
          },
        },
      });
      postCount++;
    }
  }

  console.log(
    `Imported/updated ${boardCount} boards (deduplicated from 50 list entries) and created ${postCount} starter post(s).`
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
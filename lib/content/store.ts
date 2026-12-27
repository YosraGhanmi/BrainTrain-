import { cache } from 'react';
import { prisma } from '@/lib/db/prisma';
import { defaultTechnologies } from './technologies';
import { parseAgeRange } from './age-range';
import { PROGRAM_KEYS, COURSES_STORY_TEXT_KEYS, STATION_PAGE_TEXT_KEYS } from './types';
import { DEFAULT_PALMARES } from './palmares-defaults';
import { DEFAULT_EVENTS } from './events-defaults';
import { normalizeGaId } from '@/lib/analytics/ga';
import { DEFAULT_HOLIDAY_CAMP, normalizeHolidayCamp } from './holiday-camp';
import type { SiteContent, HeroVideo, HeroText, ProgramCard, MethodContent, AboutContent, ContactContent, FaqContent, ProgramKey, LocalizedString, StatEntry, TimelineEntry, CourseEntry, AgeGroupEntry, NewsPost, CalendarEvent, ClassFormat, SummerSchoolSettings, PalmaresContent, EventsContent, CoursesStoryContent, CoursesStoryTextKey, StationPageContent, StationPageTextKey } from './types';

// See migrate() below
const CONTENT_REVISION = 4;
// Age group page headings and intros (English) used before revision 2
const EARLIER_PAGE_TEXTS = [
  'First steps into technology, *one discovery at a time*',
  'Emotions, ideas, structures and simple robots, explored through play with a coach by their side.',
  'Code, build and invent *their own projects*',
  'Robotics, coding and entrepreneurship basics through hands-on, playful projects.',
  'Lead projects that *prepare them for what comes next*',
  'Advanced Python, robotics and entrepreneurship to prepare teens for real-world challenges.',
];
// The age groups' names before they became stations, in both languages
const OLD_STAGE_NAMES = ['Little Explorers', 'Young Builders', 'Inventors', 'Innovators', 'Les petits explorateurs', 'Les jeunes bâtisseurs', 'Les inventeurs', 'Les innovateurs'];
// No red anywhere on the site: course colours that were red become violet
const RED_COURSE_COLORS = ['#ff5a5f', '#ef4444', '#ef4b4b', '#d93f3f', '#e8303a', '#c83030', '#ff5d73', '#ca3035'];
const VIOLET = '#8b6cff';
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

// Everything the admin dashboard edits about the public site is one JSON
// document in the site_content table (see prisma/schema.prisma).

// Search engine title and meta description of each course page, by course
// slug. Editable per course in the admin (Courses > course > Search engines).
const DEFAULT_SEO: Record<string, { title: LocalizedString; description: LocalizedString }> = {
  'tech-explorers-4-5': {
    title: {
      en: 'Robotics for Kids Aged 4–5 in Sousse | Tech Explorers – Braintrain',
      fr: 'Robotique pour enfants 4–5 ans à Sousse | Tech Explorers – Braintrain',
    },
    description: {
      en: 'Your 4–5 year old builds mechanisms, guides a small robot (Tiny Bot, Thymio) and writes their first commands. 1.5 hours a week in Khzema, Sousse.',
      fr: 'Votre enfant de 4–5 ans construit des mécanismes, guide un petit robot (Tiny Bot, Thymio) et écrit ses premières commandes. 1h30/semaine à Khzema, Sousse.',
    },
  },
  'robotique-6-9': {
    title: {
      en: 'Robotics Classes for Kids Aged 6–9 in Sousse | Braintrain Academy',
      fr: 'Cours de robotique pour enfants 6–9 ans à Sousse | Braintrain Academy',
    },
    description: {
      en: 'Your child builds and programs a robot that moves and reacts to its surroundings. Groups of 12 max, 2-hour sessions in Sousse.',
      fr: 'Votre enfant construit et programme un robot qui se déplace et réagit à son environnement. Groupes de 12 max, séances de 2h à Sousse.',
    },
  },
  'robotique-10-13': {
    title: {
      en: 'Robotics Classes for Ages 10–13 in Sousse | Braintrain Academy',
      fr: 'Cours de robotique 10–13 ans à Sousse | Braintrain Academy',
    },
    description: {
      en: 'Your child designs a robot, wires its sensors and programs it to complete a mission on its own. Preparation for robotics challenges.',
      fr: 'Votre enfant conçoit un robot, câble ses capteurs et le programme pour réussir une mission en autonomie. Préparation aux défis de robotique.',
    },
  },
  'robotique-14-18': {
    title: {
      en: 'Robotics for Teens Aged 14–18 in Sousse | Competitions | Braintrain',
      fr: 'Robotique pour ados 14–18 ans à Sousse | Compétitions | Braintrain',
    },
    description: {
      en: 'Advanced robots, programming and preparation for national and international competitions (FIRST LEGO League). Classes in Khzema, Sousse.',
      fr: 'Robots avancés, programmation et préparation aux compétitions nationales et internationales (FIRST LEGO League). Cours à Khzema, Sousse.',
    },
  },
  'programmation-6-9': {
    title: {
      en: 'Coding Classes for Kids Aged 6–9 in Sousse | Braintrain Academy',
      fr: 'Cours de programmation pour enfants 6–9 ans à Sousse | Braintrain',
    },
    description: {
      en: 'Your child learns to code by creating their own animated story and a small game, using loops and conditions. 2-hour sessions in Sousse.',
      fr: 'Votre enfant apprend à coder en créant sa propre histoire animée et un petit jeu, avec boucles et conditions. Séances de 2h à Sousse.',
    },
  },
  'programmation-10-13': {
    title: {
      en: 'Coding for Ages 10–13 in Sousse | Games and Apps | Braintrain',
      fr: 'Cours de coding 10–13 ans à Sousse | Jeux et applications | Braintrain',
    },
    description: {
      en: 'Your child codes a complete game or app, from the idea to a working version, and learns to find and fix bugs.',
      fr: "Votre enfant code un jeu ou une application complète, de l'idée à la version qui fonctionne, et apprend à corriger ses erreurs.",
    },
  },
  'python-14-18': {
    title: {
      en: 'Python Classes for Teens Aged 14–18 in Sousse | Braintrain Academy',
      fr: 'Cours de Python pour ados 14–18 ans à Sousse | Braintrain Academy',
    },
    description: {
      en: 'Scripts, small games and useful tools: your teen learns real programming with Python. Groups of 12 max in Khzema, Sousse.',
      fr: 'Scripts, petits jeux et outils utiles : votre ado apprend la vraie programmation en Python. Groupes de 12 max à Khzema, Sousse.',
    },
  },
  'entrepreneuriat-6-9': {
    title: {
      en: 'Entrepreneurship for Kids Aged 6–9 in Sousse | Braintrain Academy',
      fr: 'Entrepreneuriat pour enfants 6–9 ans à Sousse | Braintrain Academy',
    },
    description: {
      en: 'Your child invents a product, builds a prototype and presents it confidently in front of an audience.',
      fr: 'Votre enfant invente un produit, fabrique un prototype et le présente avec assurance devant un public.',
    },
  },
  'entrepreneuriat-10-13': {
    title: {
      en: 'Entrepreneurship for Ages 10–13 in Sousse | Business Plan & Pitch | Braintrain',
      fr: 'Entrepreneuriat 10–13 ans à Sousse | Business plan et pitch | Braintrain',
    },
    description: {
      en: 'Your child turns an idea into a mini business plan: customers, price, budget and pitch.',
      fr: 'Votre enfant transforme une idée en mini business plan : clients, prix, budget et pitch.',
    },
  },
  'entrepreneuriat-14-18': {
    title: {
      en: 'Entrepreneurship for Teens Aged 14–18 in Sousse | Startup Project | Braintrain',
      fr: 'Entrepreneuriat pour ados 14–18 ans à Sousse | Projet startup | Braintrain',
    },
    description: {
      en: 'Your teen runs a startup project from start to finish and pitches it to a jury, just like a real founder.',
      fr: 'Votre ado mène un projet de startup de A à Z et le présente devant un jury, comme un vrai fondateur.',
    },
  },
  'electronique-10-13': {
    title: {
      en: 'Electronics Classes for Kids Aged 10–13 in Sousse | Braintrain',
      fr: "Cours d'électronique pour enfants 10–13 ans à Sousse | Braintrain",
    },
    description: {
      en: 'Your child reads a simple diagram and safely builds working circuits with LEDs, buttons and sensors.',
      fr: 'Votre enfant lit un schéma simple et monte de vrais circuits avec LED, boutons et capteurs, en toute sécurité.',
    },
  },
  'impression-design-3d-10-13': {
    title: {
      en: '3D Printing & Design for Kids Aged 10–13 in Sousse | Braintrain',
      fr: 'Impression 3D et design pour enfants 10–13 ans à Sousse | Braintrain',
    },
    description: {
      en: 'From sketch to real object: your child models their own object in 3D and prints it on a 3D printer.',
      fr: "Du croquis à l'objet réel : votre enfant modélise son objet en 3D et l'imprime sur une imprimante 3D.",
    },
  },
};

function withDefaultSeo(courses: Omit<CourseEntry, 'seoTitle' | 'seoDescription'>[]): CourseEntry[] {
  return courses.map((c) => ({
    ...c,
    seoTitle: DEFAULT_SEO[c.slug]?.title ?? { en: '', fr: '' },
    seoDescription: DEFAULT_SEO[c.slug]?.description ?? { en: '', fr: '' },
  }));
}

const DEFAULT_CONTENT: SiteContent = {
  heroVideo: { src: '/hero/hero.mp4', poster: '/hero/hero-poster.jpg' },
  heroText: {
    headline: {
      en: 'Spark their *curiosity*.\nHelp their ideas\n*come to life*.',
      fr: 'Éveillez sa *curiosité*.\nAidez ses idées\nà *prendre vie*.',
    },
    lead: {
      en: 'At Braintrain Academy, young people aged 4 to 18 discover technology and entrepreneurship through hands-on projects, to better understand, create and grow in confidence.',
      fr: "À Braintrain Academy, les jeunes de 4 à 18 ans découvrent la technologie et l'entrepreneuriat à travers des projets concrets, pour mieux comprendre, créer et avoir confiance en eux.",
    },
  },
  programs: {
    yearRound: {
      title: { en: 'Year-round programme', fr: 'Programme annuel' },
      subtitle: { en: 'Every week, all year long', fr: "Chaque semaine, toute l'année" },
      body: {
        en: 'Weekly sessions all through the school year, so your child grows step by step.',
        fr: "Des séances chaque semaine, tout au long de l'année scolaire, pour que votre enfant progresse pas à pas.",
      },
      badge: { en: 'Ages 4 to 18', fr: 'De 4 à 18 ans' },
      detailsLabel: { en: 'On the programme', fr: 'Au programme' },
      details: { en: 'Robotics · Coding · AI · Entrepreneurship', fr: 'Robotique · Code · IA · Entrepreneuriat' },
      image: '/age/6-9.jpg',
    },
    summer: {
      title: { en: 'Summer Academy', fr: 'Summer Academy' },
      subtitle: { en: 'Learning through play', fr: "Apprendre en s'amusant" },
      body: {
        en: 'Summer is for learning too: hands-on camps to build, code and create during the holidays.',
        fr: "L'été aussi, on apprend en s'amusant : des stages pour construire, coder et créer pendant les vacances.",
      },
      badge: { en: 'Summer holidays', fr: "Vacances d'été" },
      detailsLabel: { en: 'On the programme', fr: 'Au programme' },
      details: { en: 'Camps · Workshops · Team projects', fr: 'Stages · Ateliers · Projets en équipe' },
      image: '/age/4-5.jpg',
    },
    competitions: {
      title: { en: 'International competitions', fr: 'Compétitions internationales' },
      subtitle: { en: 'Tunisia on the world stage', fr: 'La Tunisie sur la scène mondiale' },
      body: {
        en: "More than a school: our students carry Tunisia's colours onto the world stage and grow into tomorrow's leaders.",
        fr: "Plus qu'une école : nos élèves portent les couleurs de la Tunisie sur la scène internationale et deviennent les leaders de demain.",
      },
      badge: { en: 'Competition teams', fr: 'Équipes de compétition' },
      detailsLabel: { en: 'Competitions', fr: 'Compétitions' },
      details: { en: 'FIRST LEGO League · International contests', fr: 'FIRST LEGO League · Concours internationaux' },
      image: '/courses/robotique.png',
    },
    events: {
      title: { en: 'Our events', fr: 'Nos événements' },
      subtitle: { en: 'The highlights of every year', fr: "Les temps forts de l'année" },
      body: {
        en: 'Robotics challenges, project showcases, the closing ceremony: every year we celebrate together what the children have built.',
        fr: 'Défis de robotique, expos de projets, cérémonie de clôture : chaque année, on célèbre ensemble ce que les enfants ont construit.',
      },
      badge: { en: 'Every year', fr: 'Chaque année' },
      detailsLabel: { en: 'Highlights', fr: 'Temps forts' },
      details: { en: 'Robotics challenge · Closing ceremony · Project showcase', fr: 'Défi robotique · Cérémonie de clôture · Expo projets' },
      image: '/ALL.jpg',
    },
  },
  footer: {
    tagline: {
      en: 'A Tunisian multidisciplinary academy for young minds aged 4 to 18, where curiosity becomes skill.',
      fr: 'Une académie tunisienne pluridisciplinaire pour les jeunes esprits de 4 à 18 ans, où la curiosité devient compétence.',
    },
  },
  analytics: { gaMeasurementId: 'G-XG7K4Y0DD0' },
  timelineIntro: {
    heading: {
      en: 'Step by step, *celebrate our victories* with us',
      fr: 'Pas à pas, *célébrez nos victoires* avec nous',
    },
    intro: {
      en: 'These are the milestones BrainTrain has reached, one victory at a time. With you by our side we will go even further and build the future together. *Be part of BrainTrain, be part of the future.*',
      fr: "Voici les étapes que BrainTrain a franchies, une victoire après l'autre. Avec vous à nos côtés, nous irons encore plus loin et construirons l'avenir ensemble. *Faites partie de BrainTrain, faites partie de l'avenir.*",
    },
  },
  method: {
    heading: { en: 'Our method', fr: 'Notre méthode' },
    intro: {
      en: 'A complete, step-by-step approach to *unlock the potential* of your child',
      fr: 'Une approche complète et progressive pour *révéler le potentiel* de votre enfant',
    },
    steps: [
      {
        title: { en: 'Guided inquiry', fr: 'Investigation guidée' },
        body: {
          en: 'Asking questions, observing and experimenting to understand how things work and put ideas to the test.',
          fr: 'Questionner, observer et expérimenter pour comprendre comment les choses fonctionnent et vérifier ses idées.',
        },
      },
      {
        title: { en: 'Interdisciplinary projects', fr: 'Projets interdisciplinaires' },
        body: {
          en: 'Bringing technology and entrepreneurship together to create, test and present useful solutions, as a team.',
          fr: 'Relier technologie et entrepreneuriat pour créer, tester et présenter des solutions utiles, en équipe.',
        },
      },
      {
        title: { en: 'Structured progression', fr: 'Progression structurée' },
        body: {
          en: 'Age-based pathways and step-by-step modules to build skills and grow more independent.',
          fr: 'Des parcours par âge et des modules progressifs pour développer ses compétences et gagner en autonomie.',
        },
      },
      {
        title: { en: 'Regular assessment', fr: 'Évaluation régulière' },
        body: {
          en: 'After several sessions in each module, the coach reviews what has been learned and points out what to strengthen.',
          fr: 'Après plusieurs séances dans chaque module, le coach évalue les acquis et identifie les points à renforcer.',
        },
      },
    ],
  },
  coursesStory: {
    eyebrow: { en: 'Our courses, ages 4 to 18', fr: 'Nos cours, de 4 à 18 ans' },
    heading: {
      en: 'Your child uses technology every day. Here, they *learn to create it*.',
      fr: 'Votre enfant utilise la technologie chaque jour. Ici, il *apprend à la créer*.',
    },
    intro: {
      en: 'The future will be built with AI and technology. We make sure your child is one of the people building it.',
      fr: "L'avenir se construira avec l'IA et la technologie. Nous faisons en sorte que votre enfant fasse partie de ceux qui le construisent.",
    },
    levelTestNote: {
      en: 'Already has robotics or coding experience? Your child takes a level test first.',
      fr: "Votre enfant a déjà fait de la robotique ou de la programmation ? Il passe d'abord un test de niveau.",
    },
    problemRoadTitle: { en: 'The problem', fr: 'Le constat' },
    problemRoadText: {
      en: 'Children grow up surrounded by technology. What they learn at school is a start, but to compete and build tomorrow’s tech, they need more.',
      fr: "Les enfants grandissent entourés de technologie. Ce qu'ils apprennent à l'école est un début, mais pour rivaliser et construire la technologie de demain, il leur faut plus.",
    },
    answerRoadTitle: { en: 'Our answer', fr: 'Notre réponse' },
    answerRoadText: {
      en: 'A place where children learn by building, step by step.',
      fr: 'Un lieu où les enfants apprennent en construisant, pas à pas.',
    },
    visionRoadTitle: { en: 'Our vision', fr: 'Notre vision' },
    visionRoadText: {
      en: 'Children who don’t just use technology, but build tomorrow’s world with it.',
      fr: 'Des enfants qui ne se contentent pas d’utiliser la technologie, mais qui construisent avec elle le monde de demain.',
    },
    problemEyebrow: { en: 'The real problem', fr: 'Le vrai problème' },
    problemHeading: {
      en: 'The problem isn’t that technology isn’t taught. *It’s that it’s no longer enough.*',
      fr: 'Le problème n’est pas que la technologie ne soit pas enseignée. *C’est que cela ne suffit plus.*',
    },
    problemIntro: {
      en: 'In many schools, technology is still taught in a narrow scope. It doesn’t give students the skills they need today, or give the school the impact it deserves.',
      fr: "Dans beaucoup d'écoles, la technologie est encore enseignée dans un cadre étroit. Elle ne donne pas aux élèves les compétences dont ils ont besoin aujourd'hui, ni à l'école l'impact qu'elle mérite.",
    },
    problemImage: '/courses/problem-robot.jpg',
    problemImageAlt: {
      en: 'Two Braintrain students working together to assemble a small robot',
      fr: 'Deux élèves de Braintrain assemblent ensemble un petit robot',
    },
    problemTags: [
      { en: 'Code', fr: 'Code' },
      { en: 'AI', fr: 'IA' },
      { en: 'Robotics', fr: 'Robotique' },
    ],
    problems: [
      {
        title: { en: 'Traditional content', fr: 'Un contenu traditionnel' },
        body: {
          en: 'The subject doesn’t keep up with what students need in a fast-changing digital world.',
          fr: 'La matière ne suit pas ce dont les élèves ont besoin dans un monde numérique qui change vite.',
        },
      },
      {
        title: { en: 'Limited impact', fr: 'Un impact limité' },
        body: {
          en: 'Students finish the subject without building a real skill they can rely on.',
          fr: 'Les élèves terminent la matière sans avoir acquis une vraie compétence sur laquelle compter.',
        },
      },
      {
        title: { en: 'Weak results', fr: 'Des résultats faibles' },
        body: {
          en: 'No projects that show the impact, and no work students can present to parents and the community.',
          fr: "Aucun projet qui montre l'impact, et aucun travail que les élèves peuvent présenter aux parents et à la communauté.",
        },
      },
      {
        title: { en: 'Not enough value', fr: 'Pas assez de valeur' },
        body: {
          en: 'The subject doesn’t raise the school’s academic standing as much as it could.',
          fr: "La matière ne valorise pas autant qu'elle le pourrait le niveau académique de l'école.",
        },
      },
    ],
    answerEyebrow: { en: 'Our answer', fr: 'Notre réponse' },
    answerHeading: {
      en: '*Technology education*, rebuilt to be clear and practical.',
      fr: "*L'enseignement de la technologie*, repensé pour être clair et concret.",
    },
    answerIntro: {
      en: "A modern programme with clearer foundations, up-to-date content and a learning experience closer to children's future.",
      fr: "Un programme moderne, avec des bases plus claires, un contenu à jour et une expérience d'apprentissage plus proche de l'avenir des enfants.",
    },
    answers: [
      {
        title: { en: 'A complete curriculum', fr: 'Un programme complet' },
        body: {
          en: 'A clear structure that starts from the first level and grows with the child year after year.',
          fr: "Une structure claire qui part du premier niveau et grandit avec l'enfant, année après année.",
        },
      },
      {
        title: { en: 'Coding and AI', fr: 'Programmation et IA' },
        body: {
          en: 'Modern concepts built into the programme, not added on as an extra.',
          fr: 'Des notions modernes intégrées au programme, pas ajoutées en option.',
        },
      },
      {
        title: { en: 'Hands-on learning', fr: 'Apprendre en pratiquant' },
        body: {
          en: 'Every unit is built around real projects, not theory alone.',
          fr: "Chaque module s'articule autour de vrais projets, pas seulement de la théorie.",
        },
      },
      {
        title: { en: 'Digital skills for life', fr: 'Des compétences numériques pour la vie' },
        body: {
          en: 'Children gain thinking and working tools that stay with them long after the classroom.',
          fr: 'Les enfants acquièrent des outils de réflexion et de travail qui les accompagnent bien après la classe.',
        },
      },
    ],
    visionEyebrow: { en: 'Our vision', fr: 'Notre vision' },
    visionHeading: {
      en: 'A generation of Tunisian children who don’t just use technology, but *build tomorrow’s world* with it.',
      fr: 'Une génération d’enfants tunisiens qui ne se contentent pas d’utiliser la technologie, mais qui *construisent avec elle le monde de demain*.',
    },
    visions: [
      {
        title: { en: 'Reveal', fr: 'Révéler' },
        body: {
          en: 'We believe every child has a potential waiting to be discovered.',
          fr: 'Nous croyons que chaque enfant a un potentiel qui ne demande qu’à être découvert.',
        },
      },
      {
        title: { en: 'Create', fr: 'Créer' },
        body: {
          en: 'Through our programmes, children learn to build, create, communicate and defend their solutions.',
          fr: 'Grâce à nos programmes, les enfants apprennent à construire, créer, communiquer et défendre leurs solutions.',
        },
      },
      {
        title: { en: 'Lead', fr: 'Mener' },
        body: {
          en: "Our students are Tunisia's ambassadors at Arab and international competitions, and we want many more to follow.",
          fr: 'Nos élèves représentent la Tunisie dans les compétitions arabes et internationales, et nous voulons que beaucoup d’autres suivent.',
        },
      },
    ],
    pickHeading: { en: 'Where does your child start?', fr: 'Par où votre enfant commence-t-il ?' },
    pickIntro: { en: 'Pick an age group to see its courses.', fr: "Choisissez une tranche d'âge pour voir ses cours." },
    trialMessage: {
      en: 'Hello Braintrain Academy, I would like to book a free trial class for my child ({age}).',
      fr: "Bonjour Braintrain Academy, je souhaite réserver une séance d'essai gratuite pour mon enfant ({age}).",
    },
    levelTestMessage: {
      en: 'Hello Braintrain Academy, my child already has some experience. I would like to book a level test ({age}).',
      fr: 'Bonjour Braintrain Academy, mon enfant a déjà un peu d’expérience. Je souhaite réserver un test de niveau ({age}).',
    },
  },
  stationPage: {
    coursesHeading: { en: 'What your child will learn and build', fr: 'Ce que votre enfant va apprendre et construire' },
    coursesIntro: {
      en: 'Choose a course to see what your child learns and the technologies they use.',
      fr: "Choisissez un cours pour voir ce que votre enfant apprend et les technologies qu'il utilise.",
    },
    ctaHeading: {
      en: 'Try a real session\nbefore you *enroll.*',
      fr: 'Essayez une vraie séance\navant de vous *inscrire.*',
    },
    ctaText: {
      en: 'Your child spends {duration} with the group and the coach, working on a real project. You see the place, ask your questions and decide after.',
      fr: 'Votre enfant passe {duration} avec le groupe et le coach, sur un vrai projet. Vous découvrez le lieu, posez vos questions et décidez ensuite.',
    },
  },
  about: {
    images: ['/ALL.png', '/About us 2.jpg', '/About us 1.jpg', '/About us 3.jpg'],
    eyebrow: { en: 'About BrainTrain', fr: 'À propos de BrainTrain' },
    heading: {
      en: 'What if your child could go *further* than they ever imagined?',
      fr: "Et si votre enfant allait *plus loin* que ce qu'il imagine ?",
    },
    story: {
      en: [
        'It all began in *October 2023, in Sousse*, with one conviction: every child has a potential just waiting to be discovered.',
        'Robotics, coding, AI, 3D design, entrepreneurship: at BrainTrain, children become *the drivers of their own discoveries*. They imagine, experiment and build, gaining creativity, logic and self-confidence along the way.',
        "Our students already carry *Tunisia's colours* at the FIRST LEGO League and the Arab Championship, and on international stages in Greece and Jordan.",
      ].join('\n\n'),
      fr: [
        "Tout a commencé en *octobre 2023, à Sousse*, avec une conviction : chaque enfant a un potentiel qui ne demande qu'à être découvert.",
        'Robotique, programmation, IA, design 3D, entrepreneuriat : chez BrainTrain, les enfants deviennent *acteurs de leurs découvertes*. Ils imaginent, expérimentent et construisent, et gagnent en créativité, en logique et en confiance en soi.',
        'Nos élèves portent déjà *les couleurs de la Tunisie* à la FIRST LEGO League, au Championnat arabe et sur des scènes internationales en Grèce et en Jordanie.',
      ].join('\n\n'),
    },
    closing: {
      en: "Our ambition? That every child helps build tomorrow's world.",
      fr: 'Notre ambition ? Que chaque enfant contribue à construire le monde de demain.',
    },
    facts: [
      { value: { en: 'Sousse', fr: 'Sousse' }, label: { en: 'Tunisia', fr: 'Tunisie' } },
      { value: { en: '4 to 18', fr: '4 à 18 ans' }, label: { en: 'Years old', fr: 'Nos élèves' } },
    ],
  },
  sponsors: [
    '/partners/American corner.png',
    '/partners/Ecole Internationale Francaise.jpg',
    '/partners/amideast.png',
    '/partners/arsii.jpg',
    '/partners/asediact.jpg',
    '/partners/class quiz.jpg',
    '/partners/jci.jpg',
    '/partners/ministere.png',
    '/partners/novation city.jpg',
    '/partners/robotna.jpg',
  ],
  stats: [
    {
      value: 12,
      label: { en: 'Courses', fr: 'Cours' },
    },
    {
      value: 1500,
      label: { en: 'Students', fr: 'Élèves' },
    },
    {
      value: 19,
      label: { en: 'Trophies', fr: 'Trophées' },
    },
  ],
  achievementsImages: [
    '/ach/ALL.jpg',
    '/ach/h.jpg',
    '/ach/hh.jpg',
    '/ach/j.jpg',
    '/ach/jk.jpg',
    '/ach/ml.jpg',
    '/ach/oman.jpg',
    '/ach/t.jpg',
    '/ach/w.jpg',
    '/ach/win.jpg',
    '/ach/winnn.jpg',
    '/ach/ww.png',
  ],
  timeline: [
    {
      date: { en: 'October 2023', fr: 'Octobre 2023' },
      title: { en: 'BrainTrain is founded', fr: 'Création de BrainTrain' },
      logo: true,
      summary: {
        en: 'A Tunisian academy opens its doors with one idea: let kids learn by building.',
        fr: 'Une académie tunisienne ouvre ses portes avec une idée : faire apprendre les enfants en construisant.',
      },
    },
    {
      date: { en: 'February 2025', fr: 'Février 2025' },
      title: {
        en: 'FIRST® LEGO® League Tunisia 2025: national participation',
        fr: 'FIRST® LEGO® League Tunisie 2025 : participation nationale',
      },
      logo: false,
      summary: { en: '', fr: '' },
      facebookUrl: 'https://www.facebook.com/share/p/1EKdYAzwfw/',
    },
    {
      date: { en: 'May 2025', fr: 'Mai 2025' },
      title: { en: 'FIRST® LEGO® League World Competition', fr: 'Compétition internationale FIRST® LEGO® League' },
      logo: false,
      summary: {
        en: 'International participation at the FLL in Greece.',
        fr: 'Participation internationale à la FLL en Grèce.',
      },
      facebookUrl: 'https://www.facebook.com/share/v/1JofUcLoNG/',
    },
    {
      date: { en: 'August 2025', fr: 'Août 2025' },
      title: { en: 'Inspire Talks', fr: 'Inspire Talks' },
      logo: false,
      summary: { en: '', fr: '' },
      facebookUrl: 'https://www.facebook.com/share/p/1C4ipVcNkQ/',
    },
    {
      date: { en: 'September 2025', fr: 'Septembre 2025' },
      title: { en: 'Closing Ceremony', fr: 'Cérémonie de clôture' },
      logo: true,
      summary: { en: '', fr: '' },
      facebookUrl: 'https://www.facebook.com/share/v/18WxmyTEHb/',
    },
    {
      date: { en: 'December 2025', fr: 'Décembre 2025' },
      title: { en: 'Arab Championship: 3 prizes', fr: 'Championnat arabe : 3 prix' },
      logo: false,
      summary: {
        en: 'The season closes with three wins at the Arab level.',
        fr: 'La saison se termine avec trois victoires au niveau arabe.',
      },
      facebookUrl: 'https://www.facebook.com/share/p/1GgBnrf4Bx/',
    },
    {
      date: { en: 'March 2026', fr: 'Mars 2026' },
      title: { en: 'FLL national qualification', fr: 'Qualification nationale FLL' },
      logo: false,
      summary: { en: 'We qualified for the second time.', fr: 'Nous nous sommes qualifiés pour la deuxième fois.' },
      facebookUrl: 'https://www.facebook.com/share/p/1GgBnrf4Bx/',
    },
    {
      date: { en: 'April 2026', fr: 'Avril 2026' },
      title: { en: 'National competition for kids aged 6-9', fr: 'Compétition nationale pour les 6-9 ans' },
      logo: false,
      summary: { en: '', fr: '' },
      facebookUrl: 'https://www.facebook.com/share/v/1KRb2XBszp/',
    },
    {
      date: { en: 'May 2026', fr: 'Mai 2026' },
      title: { en: 'International participation in Greece', fr: 'Participation internationale en Grèce' },
      logo: false,
      summary: {
        en: 'Representing Tunisia abroad once again.',
        fr: "Nous représentons à nouveau la Tunisie à l'étranger.",
      },
      facebookUrl: 'https://www.facebook.com/share/r/1Edh8mNZdD/',
    },
    {
      date: { en: 'August 2026', fr: 'Août 2026' },
      title: { en: 'Inspire Talks', fr: 'Inspire Talks' },
      logo: false,
      summary: { en: '', fr: '' },
      facebookUrl: 'https://www.facebook.com/share/p/1JRtdJvj5j/',
    },
    {
      date: { en: 'September 2026', fr: 'Septembre 2026' },
      title: { en: 'Closing Ceremony', fr: 'Cérémonie de clôture' },
      logo: true,
      summary: { en: 'Coming soon', fr: 'Bientôt' },
    },
  ],
  faq: {
    heading: { en: 'Frequently asked', fr: 'Questions' },
    headingAccent: { en: 'questions', fr: 'fréquentes' },
    items: [
      {
        question: { en: 'What is BrainTrain Academy?', fr: "Qu'est-ce que BrainTrain Academy ?" },
        answer: {
          en: "BrainTrain Academy is a Tunisian robotics and technology academy for young people aged 4 to 18, founded in October 2023 in Sousse. Our students carry Tunisia's colours at the FIRST LEGO League and the Arab Championship, and on international stages in Greece and Jordan.",
          fr: 'BrainTrain Academy est une académie tunisienne de robotique et de technologie pour les jeunes de 4 à 18 ans, fondée en octobre 2023 à Sousse. Nos élèves portent les couleurs de la Tunisie à la FIRST LEGO League, au Championnat arabe et sur des scènes internationales en Grèce et en Jordanie.',
        },
        showPreinscriptionButton: false,
      },
      {
        question: { en: 'Where is BrainTrain Academy?', fr: 'Où se trouve BrainTrain Academy ?' },
        answer: {
          en: 'We are in Khezama, Sousse, Tunisia. You will find our address and a map in the contact section just above.',
          fr: 'Nous sommes à Khezama, à Sousse, en Tunisie. Vous trouverez notre adresse et un plan dans la section contact juste au-dessus.',
        },
        showPreinscriptionButton: false,
      },
      {
        question: { en: 'What programmes do you offer?', fr: 'Quels programmes proposez-vous ?' },
        answer: {
          en: 'We offer three programmes: the year-round programme, with weekly sessions all through the school year; the Summer Academy, with hands-on camps during the holidays; and international competitions, where our teams represent Tunisia abroad.',
          fr: "Nous proposons trois programmes : le programme annuel, avec des séances chaque semaine tout au long de l'année scolaire ; la Summer Academy, avec des stages pratiques pendant les vacances ; et les compétitions internationales, où nos équipes représentent la Tunisie à l'étranger.",
        },
        showPreinscriptionButton: false,
      },
      {
        question: { en: 'How do I enroll my child?', fr: 'Comment inscrire mon enfant ?' },
        answer: {
          en: 'You simply fill in the pre-registration form, and our team will contact you very soon.',
          fr: 'Il vous suffit de remplir le formulaire de préinscription, et notre équipe vous contactera très bientôt.',
        },
        showPreinscriptionButton: true,
      },
      {
        question: { en: 'What will my child learn?', fr: 'Que va apprendre mon enfant ?' },
        answer: {
          en: 'Your child will learn robotics. By the end of the programme, your child will have become an entrepreneur who can pitch in English on big stages all over the world.',
          fr: 'Votre enfant apprendra la robotique. À la fin du programme, il sera un entrepreneur capable de présenter ses projets en anglais sur les grandes scènes du monde entier.',
        },
        showPreinscriptionButton: false,
      },
    ],
  },
  contact: {
    email: { value: 'contact@braintrain.tn', href: 'mailto:contact@braintrain.tn' },
    phone: { value: '58 996 112', href: 'tel:+21658996112' },
    location: {
      value: 'Rue Gp1, Khzema Ouest, Sousse, Tunisia, 4071',
      href: 'https://www.google.com/maps/place/Braintrain+Academy/@35.8441536,10.6122719,17z/data=!3m1!4b1!4m6!3m5!1s0x12fd8b0074c0577b:0x4e986dd851ffe308!8m2!3d35.8441493!4d10.6148468!16s%2Fg%2F11vzg1d9bv?entry=tts&g_ep=EgoyMDI0MDkxOC4xKgBIAVAD',
    },
    address: { street: 'Rue Gp1, Khzema Ouest', city: 'Sousse', postalCode: '4071', country: 'TN' },
    // Monday to Sunday
    hours: [
      { opens: '', closes: '' },
      { opens: '', closes: '' },
      { opens: '09:00', closes: '18:00' },
      { opens: '09:00', closes: '17:00' },
      { opens: '09:00', closes: '18:00' },
      { opens: '09:00', closes: '18:00' },
      { opens: '09:00', closes: '17:00' },
    ],
    mapsEmbedSrc: 'https://www.google.com/maps?q=35.8441493,10.6148468&z=17&output=embed',
    whatsapp: '+216 58 996 112',
    heading: { en: "We're with you", fr: 'On vous accompagne' },
    headingAccent: { en: 'every step of the way', fr: 'à chaque étape' },
    intro: {
      en: 'Choosing a programme for your child is an important decision. Our team advises you and helps you find the one that suits them best.',
      fr: 'Choisir une formation pour votre enfant est une décision importante. Notre équipe vous conseille et vous aide à trouver le programme le plus adapté.',
    },
    highlights: [
      { en: 'A quick reply, within 24 hours', fr: 'Réponse rapide sous 24h' },
      { en: "Advice tailored to your child's age and profile", fr: "Conseils personnalisés selon l'âge et le profil" },
      { en: 'Support all the way to enrolment', fr: "Accompagnement jusqu'à l'inscription" },
    ],
    cardTitle: { en: 'Contact us', fr: 'Contactez-nous' },
    cardText: {
      en: 'A question about a programme or enrolment? Message us on WhatsApp, give us a call or send us a message.',
      fr: 'Une question sur un programme ou une inscription ? Écrivez-nous sur WhatsApp, appelez-nous ou envoyez-nous un message.',
    },
  },
  socials: [
    { label: 'Facebook', href: 'https://www.facebook.com/profile.php?id=61556624844766' },
    { label: 'Instagram', href: 'https://www.instagram.com/braintrain.tn/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/company/braintrainacademy/' },
  ],
  palmares: DEFAULT_PALMARES,
  events: DEFAULT_EVENTS,
  courses: withDefaultSeo([
    {
      slug: 'robotique-6-9',
      title: { en: 'Robotics', fr: 'Robotique' },
      icon: 'Bot',
      color: '#f7b500',
      description: {
        en: 'Build, wire and program real robots from scratch. Kids design circuits, assemble chassis, and bring their creations to life through hands-on robotics challenges.',
        fr: 'Construire, câbler et programmer de vrais robots à partir de zéro. Les enfants conçoivent des circuits, assemblent des châssis et donnent vie à leurs créations à travers des défis de robotique concrets.',
      },
      sessions: 12,
      price: 0,
      ageGroupSlug: '6-9',
      category: { en: "Engineering", fr: "Ingénierie" },
      summary: {
        en: "Build, wire and program real robots from scratch.",
        fr: "Construire, câbler et programmer de vrais robots.",
      },
      outcome: {
        en: 'Your child builds and programs a robot that moves and reacts to its surroundings.',
        fr: 'Votre enfant construit et programme un robot qui se déplace et réagit à son environnement.',
      },
      tools: [],
      tagline: {
        en: 'Dream up a robot... *then bring it to life.*',
        fr: 'Imaginer un robot... *puis lui donner vie.*',
      },
      highlights: [
        {
          icon: 'Wrench',
          title: { en: 'Build', fr: 'Construire' },
          text: { en: 'Assemble chassis, motors and sensors', fr: 'Assembler châssis, moteurs et capteurs' },
        },
        {
          icon: 'Code2',
          title: { en: 'Program', fr: 'Programmer' },
          text: { en: 'Give the robot precise instructions', fr: 'Donner des ordres précis au robot' },
        },
        {
          icon: 'Trophy',
          title: { en: 'Take on challenges', fr: 'Relever des défis' },
          text: { en: 'Missions and robotics competitions', fr: 'Missions et compétitions de robotique' },
        },
      ],
      skills: [
        { en: 'Build a robot step by step', fr: 'Monter un robot étape par étape' },
        { en: 'Use motors and sensors', fr: 'Utiliser moteurs et capteurs' },
        { en: 'Program movements', fr: 'Programmer des déplacements' },
        { en: 'Test, debug and improve', fr: 'Tester, corriger, améliorer' },
        { en: 'Work as a team', fr: 'Travailler en équipe' },
      ],
    },
    {
      slug: 'robotique-10-13',
      title: { en: 'Robotics', fr: 'Robotique' },
      icon: 'Bot',
      color: '#f7b500',
      description: {
        en: 'Build, wire and program real robots from scratch. Kids design circuits, assemble chassis, and bring their creations to life through hands-on robotics challenges.',
        fr: 'Construire, câbler et programmer de vrais robots à partir de zéro. Les enfants conçoivent des circuits, assemblent des châssis et donnent vie à leurs créations à travers des défis de robotique concrets.',
      },
      sessions: 12,
      price: 0,
      ageGroupSlug: '10-13',
      category: { en: "Engineering", fr: "Ingénierie" },
      summary: {
        en: "Build, wire and program real robots from scratch.",
        fr: "Construire, câbler et programmer de vrais robots.",
      },
      outcome: {
        en: 'Your child designs a robot for a real challenge, wires its sensors and programs it to complete a mission on its own.',
        fr: 'Votre enfant conçoit un robot pour un vrai défi, câble ses capteurs et le programme pour accomplir une mission en autonomie.',
      },
      tools: [],
      tagline: {
        en: 'Dream up a robot... *then bring it to life.*',
        fr: 'Imaginer un robot... *puis lui donner vie.*',
      },
      highlights: [
        {
          icon: 'Wrench',
          title: { en: 'Build', fr: 'Construire' },
          text: { en: 'Assemble chassis, motors and sensors', fr: 'Assembler châssis, moteurs et capteurs' },
        },
        {
          icon: 'Code2',
          title: { en: 'Program', fr: 'Programmer' },
          text: { en: 'Give the robot precise instructions', fr: 'Donner des ordres précis au robot' },
        },
        {
          icon: 'Trophy',
          title: { en: 'Take on challenges', fr: 'Relever des défis' },
          text: { en: 'Missions and robotics competitions', fr: 'Missions et compétitions de robotique' },
        },
      ],
      skills: [
        { en: 'Build a robot step by step', fr: 'Monter un robot étape par étape' },
        { en: 'Use motors and sensors', fr: 'Utiliser moteurs et capteurs' },
        { en: 'Program movements', fr: 'Programmer des déplacements' },
        { en: 'Test, debug and improve', fr: 'Tester, corriger, améliorer' },
        { en: 'Work as a team', fr: 'Travailler en équipe' },
      ],
    },
    {
      slug: 'robotique-14-18',
      title: { en: 'Robotics', fr: 'Robotique' },
      icon: 'Bot',
      color: '#f7b500',
      description: {
        en: 'Build, wire and program real robots from scratch. Kids design circuits, assemble chassis, and bring their creations to life through hands-on robotics challenges.',
        fr: 'Construire, câbler et programmer de vrais robots à partir de zéro. Les enfants conçoivent des circuits, assemblent des châssis et donnent vie à leurs créations à travers des défis de robotique concrets.',
      },
      sessions: 12,
      price: 0,
      ageGroupSlug: '14-18',
      category: { en: "Engineering", fr: "Ingénierie" },
      summary: {
        en: "Build, wire and program real robots from scratch.",
        fr: "Construire, câbler et programmer de vrais robots.",
      },
      outcome: {
        en: 'Your child builds an advanced robot, codes its behavior and is ready to compete in national and international robotics challenges.',
        fr: 'Votre enfant construit un robot avancé, programme son comportement et est prêt à concourir dans des défis de robotique nationaux et internationaux.',
      },
      tools: [],
      tagline: {
        en: 'Dream up a robot... *then bring it to life.*',
        fr: 'Imaginer un robot... *puis lui donner vie.*',
      },
      highlights: [
        {
          icon: 'Wrench',
          title: { en: 'Build', fr: 'Construire' },
          text: { en: 'Assemble chassis, motors and sensors', fr: 'Assembler châssis, moteurs et capteurs' },
        },
        {
          icon: 'Code2',
          title: { en: 'Program', fr: 'Programmer' },
          text: { en: 'Give the robot precise instructions', fr: 'Donner des ordres précis au robot' },
        },
        {
          icon: 'Trophy',
          title: { en: 'Take on challenges', fr: 'Relever des défis' },
          text: { en: 'Missions and robotics competitions', fr: 'Missions et compétitions de robotique' },
        },
      ],
      skills: [
        { en: 'Build a robot step by step', fr: 'Monter un robot étape par étape' },
        { en: 'Use motors and sensors', fr: 'Utiliser moteurs et capteurs' },
        { en: 'Program movements', fr: 'Programmer des déplacements' },
        { en: 'Test, debug and improve', fr: 'Tester, corriger, améliorer' },
        { en: 'Work as a team', fr: 'Travailler en équipe' },
      ],
    },
    {
      slug: 'programmation-6-9',
      title: { en: 'Programming', fr: 'Programmation' },
      icon: 'Code2',
      color: '#3d7fff',
      description: {
        en: 'Learn to code through games and interactive projects. Students write real programs, debug logic, and build the problem-solving mindset behind every app they use.',
        fr: "Apprendre à coder à travers des jeux et des projets interactifs. Les élèves écrivent de vrais programmes, corrigent leur logique et développent l'esprit de résolution de problèmes qui se cache derrière chaque application qu'ils utilisent.",
      },
      sessions: 10,
      price: 0,
      ageGroupSlug: '6-9',
      category: { en: "Code", fr: "Code" },
      summary: {
        en: "Learn to code through games and interactive projects.",
        fr: "Apprendre à coder à travers des jeux et des projets.",
      },
      outcome: {
        en: 'Your child creates their own animated story and a small game, using loops and conditions.',
        fr: 'Votre enfant crée sa propre histoire animée et un petit jeu, avec des boucles et des conditions.',
      },
      tools: [],
      tagline: {
        en: 'Invent, code... *and play your own games.*',
        fr: 'Inventer, coder... *et jouer à ses propres jeux.*',
      },
      highlights: [
        {
          icon: 'Lightbulb',
          title: { en: 'Imagine', fr: 'Imaginer' },
          text: { en: 'Invent a game or a story', fr: 'Inventer un jeu ou une histoire' },
        },
        {
          icon: 'Code2',
          title: { en: 'Code', fr: 'Coder' },
          text: { en: 'Write real programs', fr: 'Écrire de vrais programmes' },
        },
        {
          icon: 'Bug',
          title: { en: 'Debug', fr: 'Déboguer' },
          text: { en: 'Find and fix mistakes', fr: 'Trouver et corriger les erreurs' },
        },
      ],
      skills: [
        { en: 'Think like a programmer', fr: 'Penser comme un programmeur' },
        { en: 'Use loops and conditions', fr: 'Utiliser boucles et conditions' },
        { en: 'Create interactive games', fr: 'Créer des jeux interactifs' },
        { en: 'Fix their own bugs', fr: 'Corriger ses erreurs' },
        { en: 'Present their project', fr: 'Présenter son projet' },
      ],
    },
    {
      slug: 'programmation-10-13',
      title: { en: 'Programming', fr: 'Programmation' },
      icon: 'Code2',
      color: '#3d7fff',
      description: {
        en: 'Learn to code through games and interactive projects. Students write real programs, debug logic, and build the problem-solving mindset behind every app they use.',
        fr: "Apprendre à coder à travers des jeux et des projets interactifs. Les élèves écrivent de vrais programmes, corrigent leur logique et développent l'esprit de résolution de problèmes qui se cache derrière chaque application qu'ils utilisent.",
      },
      sessions: 10,
      price: 0,
      ageGroupSlug: '10-13',
      category: { en: "Code", fr: "Code" },
      summary: {
        en: "Learn to code through games and interactive projects.",
        fr: "Apprendre à coder à travers des jeux et des projets.",
      },
      outcome: {
        en: 'Your child codes a complete game or app, from the idea to a working version, and knows how to find and fix bugs.',
        fr: "Votre enfant code un jeu ou une application complète, de l'idée à la version qui fonctionne, et sait trouver et corriger ses erreurs.",
      },
      tools: [],
      tagline: {
        en: 'Invent, code... *and play your own games.*',
        fr: 'Inventer, coder... *et jouer à ses propres jeux.*',
      },
      highlights: [
        {
          icon: 'Lightbulb',
          title: { en: 'Imagine', fr: 'Imaginer' },
          text: { en: 'Invent a game or a story', fr: 'Inventer un jeu ou une histoire' },
        },
        {
          icon: 'Code2',
          title: { en: 'Code', fr: 'Coder' },
          text: { en: 'Write real programs', fr: 'Écrire de vrais programmes' },
        },
        {
          icon: 'Bug',
          title: { en: 'Debug', fr: 'Déboguer' },
          text: { en: 'Find and fix mistakes', fr: 'Trouver et corriger les erreurs' },
        },
      ],
      skills: [
        { en: 'Think like a programmer', fr: 'Penser comme un programmeur' },
        { en: 'Use loops and conditions', fr: 'Utiliser boucles et conditions' },
        { en: 'Create interactive games', fr: 'Créer des jeux interactifs' },
        { en: 'Fix their own bugs', fr: 'Corriger ses erreurs' },
        { en: 'Present their project', fr: 'Présenter son projet' },
      ],
    },
    {
      slug: 'entrepreneuriat-6-9',
      title: { en: 'Entrepreneurship', fr: 'Entrepreneuriat' },
      icon: 'Rocket',
      color: '#8b6cff',
      description: {
        en: 'Turn ideas into real ventures. Kids learn to spot opportunities, pitch a concept, and plan a mini business from the ground up.',
        fr: 'Transformer des idées en vrais projets. Les enfants apprennent à repérer des opportunités, à présenter un concept et à planifier une mini-entreprise de A à Z.',
      },
      sessions: 8,
      price: 0,
      ageGroupSlug: '6-9',
      category: { en: "Business", fr: "Entreprise" },
      summary: {
        en: "Turn ideas into real projects and learn to pitch them.",
        fr: "Transformer ses idées en vrais projets et apprendre à les présenter.",
      },
      outcome: {
        en: 'Your child invents a product, builds a prototype and presents it confidently in front of an audience.',
        fr: 'Votre enfant invente un produit, en fabrique un prototype et le présente avec assurance devant un public.',
      },
      tools: [],
      tagline: {
        en: 'From idea to pitch... *like a real founder.*',
        fr: "De l'idée au pitch... *comme un vrai entrepreneur.*",
      },
      highlights: [
        {
          icon: 'Lightbulb',
          title: { en: 'Imagine', fr: 'Imaginer' },
          text: { en: 'Spot a problem worth solving', fr: 'Repérer un problème à résoudre' },
        },
        {
          icon: 'Rocket',
          title: { en: 'Build', fr: 'Construire' },
          text: { en: 'Create a prototype and a plan', fr: 'Créer un prototype et un plan' },
        },
        {
          icon: 'Presentation',
          title: { en: 'Pitch', fr: 'Présenter' },
          text: { en: 'Win over an audience', fr: 'Convaincre un public' },
        },
      ],
      skills: [
        { en: 'Find a good idea', fr: 'Trouver une bonne idée' },
        { en: 'Understand customers', fr: 'Comprendre ses clients' },
        { en: 'Work out a simple budget', fr: 'Calculer un budget simple' },
        { en: 'Give a pitch', fr: 'Faire un pitch' },
        { en: 'Work as a team', fr: 'Travailler en équipe' },
      ],
    },
    {
      slug: 'entrepreneuriat-10-13',
      title: { en: 'Entrepreneurship', fr: 'Entrepreneuriat' },
      icon: 'Rocket',
      color: '#8b6cff',
      description: {
        en: 'Turn ideas into real ventures. Kids learn to spot opportunities, pitch a concept, and plan a mini business from the ground up.',
        fr: 'Transformer des idées en vrais projets. Les enfants apprennent à repérer des opportunités, à présenter un concept et à planifier une mini-entreprise de A à Z.',
      },
      sessions: 8,
      price: 0,
      ageGroupSlug: '10-13',
      category: { en: "Business", fr: "Entreprise" },
      summary: {
        en: "Turn ideas into real projects and learn to pitch them.",
        fr: "Transformer ses idées en vrais projets et apprendre à les présenter.",
      },
      outcome: {
        en: 'Your child turns an idea into a mini business plan: target customers, price, budget and a pitch.',
        fr: 'Votre enfant transforme une idée en mini business plan : clients visés, prix, budget et pitch.',
      },
      tools: [],
      tagline: {
        en: 'From idea to pitch... *like a real founder.*',
        fr: "De l'idée au pitch... *comme un vrai entrepreneur.*",
      },
      highlights: [
        {
          icon: 'Lightbulb',
          title: { en: 'Imagine', fr: 'Imaginer' },
          text: { en: 'Spot a problem worth solving', fr: 'Repérer un problème à résoudre' },
        },
        {
          icon: 'Rocket',
          title: { en: 'Build', fr: 'Construire' },
          text: { en: 'Create a prototype and a plan', fr: 'Créer un prototype et un plan' },
        },
        {
          icon: 'Presentation',
          title: { en: 'Pitch', fr: 'Présenter' },
          text: { en: 'Win over an audience', fr: 'Convaincre un public' },
        },
      ],
      skills: [
        { en: 'Find a good idea', fr: 'Trouver une bonne idée' },
        { en: 'Understand customers', fr: 'Comprendre ses clients' },
        { en: 'Work out a simple budget', fr: 'Calculer un budget simple' },
        { en: 'Give a pitch', fr: 'Faire un pitch' },
        { en: 'Work as a team', fr: 'Travailler en équipe' },
      ],
    },
    {
      slug: 'entrepreneuriat-14-18',
      title: { en: 'Entrepreneurship', fr: 'Entrepreneuriat' },
      icon: 'Rocket',
      color: '#8b6cff',
      description: {
        en: 'Turn ideas into real ventures. Kids learn to spot opportunities, pitch a concept, and plan a mini business from the ground up.',
        fr: 'Transformer des idées en vrais projets. Les enfants apprennent à repérer des opportunités, à présenter un concept et à planifier une mini-entreprise de A à Z.',
      },
      sessions: 8,
      price: 0,
      ageGroupSlug: '14-18',
      category: { en: "Business", fr: "Entreprise" },
      summary: {
        en: "Turn ideas into real projects and learn to pitch them.",
        fr: "Transformer ses idées en vrais projets et apprendre à les présenter.",
      },
      outcome: {
        en: 'Your child runs a startup project from start to finish and pitches it to a jury, just like a real founder.',
        fr: 'Votre enfant mène un projet de startup de A à Z et le présente devant un jury, comme un vrai fondateur.',
      },
      tools: [],
      tagline: {
        en: 'From idea to pitch... *like a real founder.*',
        fr: "De l'idée au pitch... *comme un vrai entrepreneur.*",
      },
      highlights: [
        {
          icon: 'Lightbulb',
          title: { en: 'Imagine', fr: 'Imaginer' },
          text: { en: 'Spot a problem worth solving', fr: 'Repérer un problème à résoudre' },
        },
        {
          icon: 'Rocket',
          title: { en: 'Build', fr: 'Construire' },
          text: { en: 'Create a prototype and a plan', fr: 'Créer un prototype et un plan' },
        },
        {
          icon: 'Presentation',
          title: { en: 'Pitch', fr: 'Présenter' },
          text: { en: 'Win over an audience', fr: 'Convaincre un public' },
        },
      ],
      skills: [
        { en: 'Find a good idea', fr: 'Trouver une bonne idée' },
        { en: 'Understand customers', fr: 'Comprendre ses clients' },
        { en: 'Work out a simple budget', fr: 'Calculer un budget simple' },
        { en: 'Give a pitch', fr: 'Faire un pitch' },
        { en: 'Work as a team', fr: 'Travailler en équipe' },
      ],
    },
    {
      slug: 'jeu-intelligence-emotionnelle-4-5',
      title: { en: 'Emotional Intelligence Games', fr: "Jeu d'intelligence émotionnelle" },
      icon: 'Smile',
      color: '#6c5ce7',
      description: {
        en: 'A playful introduction to feelings and social skills, helping young children recognize, name and manage their emotions through games.',
        fr: 'Une initiation ludique aux émotions et aux compétences sociales, qui aide les jeunes enfants à reconnaître, nommer et gérer leurs émotions grâce au jeu.',
      },
      sessions: 6,
      price: 0,
      ageGroupSlug: '4-5',
      category: { en: "Emotions", fr: "Émotions" },
      summary: {
        en: "Learn to recognize and express emotions.",
        fr: "Apprendre à reconnaître et exprimer ses émotions.",
      },
      outcome: {
        en: 'Your child recognizes and names their main emotions and has simple tools to calm down and share.',
        fr: "Votre enfant reconnaît et nomme ses principales émotions et dispose d'outils simples pour se calmer et partager.",
      },
      tools: [],
      tagline: {
        en: 'Understanding emotions... *through play.*',
        fr: 'Apprendre à comprendre ses émotions... *en jouant.*',
      },
      highlights: [
        {
          icon: 'Smile',
          title: { en: 'Recognize', fr: 'Reconnaître' },
          text: { en: 'Identify their emotions', fr: 'Identifier ses émotions' },
        },
        {
          icon: 'MessageCircle',
          title: { en: 'Express', fr: 'Exprimer' },
          text: { en: 'Put feelings into words', fr: "Mettre des mots sur ce qu'il ressent" },
        },
        {
          icon: 'Flower2',
          title: { en: 'Manage', fr: 'Gérer' },
          text: { en: 'Learn ways to calm down', fr: 'Découvrir des techniques pour se calmer' },
        },
      ],
      skills: [
        { en: 'Recognize emotions', fr: 'Reconnaître ses émotions' },
        { en: 'Name them', fr: 'Les nommer' },
        { en: 'Understand what triggers them', fr: 'Comprendre ce qui les déclenche' },
        { en: 'Learn to calm down', fr: 'Apprendre à se calmer' },
        { en: 'Communicate better with others', fr: 'Mieux communiquer avec les autres' },
      ],
    },
    {
      slug: 'tech-explorers-4-5',
      title: { en: 'Tech Explorers', fr: 'Tech Explorers' },
      icon: 'Cpu',
      color: '#0ea5e9',
      description: {
        en: 'A two-year technical foundation where young children discover how things are built, how mechanisms move, how robots follow commands and how sensors help them react. Through Tiny Bot, STEAM Park and Thymio, students build engineering thinking, mechanical reasoning, robotics foundations and early coding logic through hands-on challenges: 1 session/week, 1h30, from 15 September to 15 June.',
        fr: "Une fondation technique de deux ans où les jeunes enfants découvrent comment les choses sont construites, comment les mécanismes bougent, comment les robots suivent des commandes et comment les capteurs les aident à réagir. Avec Tiny Bot, STEAM Park et Thymio, les enfants développent une pensée d'ingénieur, un raisonnement mécanique, des bases en robotique et une logique de codage précoce à travers des défis pratiques : 1 séance/semaine, 1h30, du 15 septembre au 15 juin.",
      },
      sessions: 36,
      price: 0,
      ageGroupSlug: '4-5',
      category: { en: "Technology", fr: "Technologie" },
      summary: {
        en: "Explore, create and understand the digital world.",
        fr: "Explorer, créer et comprendre le monde numérique.",
      },
      curriculum: [
        {
          title: { en: 'Year 1: Discover & Control', fr: 'Année 1 : découvrir & contrôler' },
          points: [
            {
              en: 'Engineering foundations: structures, stability and the build-test-improve habit.',
              fr: "Bases d'ingénierie : structures, stabilité et l'habitude de construire-tester-améliorer.",
            },
            {
              en: 'Mechanics: wheels, axles, gears and how motion transfers between parts.',
              fr: 'Mécanique : roues, essieux, engrenages et transfert du mouvement entre les pièces.',
            },
            {
              en: 'Meet the robot: movement commands and first guided routes.',
              fr: 'Rencontre avec le robot : commandes de mouvement et premiers parcours guidés.',
            },
            {
              en: 'Early coding: ordered sequences, prediction and first debugging.',
              fr: 'Premiers pas en code : séquences ordonnées, prédiction et premier débogage.',
            },
            {
              en: 'Sensors: how a robot detects its environment and reacts.',
              fr: 'Capteurs : comment un robot détecte son environnement et y réagit.',
            },
            {
              en: 'Capstone: a guided project combining a build with robot movement or sensing.',
              fr: 'Projet final : un projet guidé combinant construction et mouvement ou détection du robot.',
            },
          ],
        },
        {
          title: { en: 'Year 2: Plan & Create', fr: 'Année 2 : planifier & créer' },
          points: [
            {
              en: 'Purposeful design: building to a constraint and a stated success criterion.',
              fr: 'Conception réfléchie : construire selon une contrainte et un objectif précis.',
            },
            {
              en: 'Mechanisms with a purpose: gear direction, speed and input-output reasoning.',
              fr: 'Mécanismes utiles : sens et vitesse des engrenages, raisonnement entrée-sortie.',
            },
            {
              en: 'Robot planning: longer command sequences, repetition and route optimization.',
              fr: 'Planification robotique : séquences plus longues, répétition et optimisation du trajet.',
            },
            {
              en: 'Sensor logic: if-then reasoning and autonomous robot behaviors.',
              fr: 'Logique de capteurs : raisonnement si-alors et comportements autonomes du robot.',
            },
            {
              en: 'Integrated systems: structure, mechanism and robot behavior working together.',
              fr: 'Systèmes intégrés : structure, mécanisme et comportement du robot combinés.',
            },
            {
              en: 'Capstone: a full project (plan, build, code, debug and present), ready for ages 6-9.',
              fr: 'Projet final : un projet complet (planifier, construire, coder, déboguer, présenter), prêt pour les 6-9 ans.',
            },
          ],
        },
      ],
      outcome: {
        en: 'Your child builds their own mechanisms, guides a small robot and writes their first command sequences.',
        fr: 'Votre enfant construit ses propres mécanismes, guide un petit robot et écrit ses premières séquences de commandes.',
      },
      tools: ['Tiny Bot', 'STEAM Park', 'Thymio'],
      sessionHours: 1.5,
      tagline: {
        en: 'Discover how things work... *by building.*',
        fr: 'Découvrir comment tout fonctionne... *en construisant.*',
      },
      highlights: [
        {
          icon: 'Cog',
          title: { en: 'Build', fr: 'Construire' },
          text: { en: 'Structures and mechanisms', fr: 'Structures et mécanismes' },
        },
        {
          icon: 'Bot',
          title: { en: 'Steer', fr: 'Piloter' },
          text: { en: 'Guide a small robot', fr: 'Guider un petit robot' },
        },
        {
          icon: 'Puzzle',
          title: { en: 'Code', fr: 'Coder' },
          text: { en: 'First command sequences', fr: 'Premières séquences de commandes' },
        },
      ],
      skills: [
        { en: 'Build stable structures', fr: 'Construire des structures stables' },
        { en: 'Understand gears and wheels', fr: 'Comprendre engrenages et roues' },
        { en: 'Guide a robot', fr: 'Guider un robot' },
        { en: 'Create command sequences', fr: 'Créer des séquences de commandes' },
        { en: 'Discover sensors', fr: 'Découvrir les capteurs' },
      ],
    },
    {
      slug: 'jeu-intelligence-emotionnelle-6-9',
      title: { en: 'Emotional Intelligence Games', fr: "Jeu d'intelligence émotionnelle" },
      icon: 'Smile',
      color: '#6c5ce7',
      description: {
        en: 'A playful introduction to feelings and social skills, helping young children recognize, name and manage their emotions through games.',
        fr: 'Une initiation ludique aux émotions et aux compétences sociales, qui aide les jeunes enfants à reconnaître, nommer et gérer leurs émotions grâce au jeu.',
      },
      sessions: 6,
      price: 0,
      ageGroupSlug: '6-9',
      category: { en: "Emotions", fr: "Émotions" },
      summary: {
        en: "Learn to recognize and express emotions.",
        fr: "Apprendre à reconnaître et exprimer ses émotions.",
      },
      outcome: {
        en: 'Your child understands their own emotions and those of others, and handles frustration and teamwork better.',
        fr: 'Votre enfant comprend ses émotions et celles des autres, et gère mieux la frustration et le travail en équipe.',
      },
      tools: [],
      tagline: {
        en: 'Understanding emotions... *through play.*',
        fr: 'Apprendre à comprendre ses émotions... *en jouant.*',
      },
      highlights: [
        {
          icon: 'Smile',
          title: { en: 'Recognize', fr: 'Reconnaître' },
          text: { en: 'Identify their emotions', fr: 'Identifier ses émotions' },
        },
        {
          icon: 'MessageCircle',
          title: { en: 'Express', fr: 'Exprimer' },
          text: { en: 'Put feelings into words', fr: "Mettre des mots sur ce qu'il ressent" },
        },
        {
          icon: 'Flower2',
          title: { en: 'Manage', fr: 'Gérer' },
          text: { en: 'Learn ways to calm down', fr: 'Découvrir des techniques pour se calmer' },
        },
      ],
      skills: [
        { en: 'Recognize emotions', fr: 'Reconnaître ses émotions' },
        { en: 'Name them', fr: 'Les nommer' },
        { en: 'Understand what triggers them', fr: 'Comprendre ce qui les déclenche' },
        { en: 'Learn to calm down', fr: 'Apprendre à se calmer' },
        { en: 'Communicate better with others', fr: 'Mieux communiquer avec les autres' },
      ],
    },
    {
      slug: 'electronique-10-13',
      title: { en: 'Electronics', fr: 'Électronique' },
      icon: 'CircuitBoard',
      color: '#00b894',
      description: {
        en: 'Hands-on exploration of circuits, sensors and components. Students learn how electricity powers the devices around them by building their own working circuits.',
        fr: "Une exploration pratique des circuits, des capteurs et des composants. Les élèves découvrent comment l'électricité alimente les appareils qui les entourent en construisant leurs propres circuits.",
      },
      sessions: 10,
      price: 0,
      ageGroupSlug: '10-13',
      category: { en: "Circuits", fr: "Circuits" },
      summary: {
        en: "Build working circuits and discover how electricity powers devices.",
        fr: "Construire de vrais circuits et comprendre le fonctionnement de l’électricité.",
      },
      outcome: {
        en: 'Your child reads a simple circuit diagram and builds working circuits with LEDs, buttons and sensors.',
        fr: 'Votre enfant lit un schéma électrique simple et réalise des circuits qui fonctionnent avec LED, boutons et capteurs.',
      },
      tools: [],
      tagline: {
        en: 'Understand electricity... *by making it flow.*',
        fr: "Comprendre l'électricité... *en la faisant circuler.*",
      },
      highlights: [
        {
          icon: 'CircuitBoard',
          title: { en: 'Wire', fr: 'Câbler' },
          text: { en: 'Build their own circuits', fr: 'Monter ses propres circuits' },
        },
        {
          icon: 'Zap',
          title: { en: 'Understand', fr: 'Comprendre' },
          text: { en: 'Current, voltage and components', fr: 'Courant, tension et composants' },
        },
        {
          icon: 'Lightbulb',
          title: { en: 'Invent', fr: 'Inventer' },
          text: { en: 'Create objects that react', fr: 'Créer des objets qui réagissent' },
        },
      ],
      skills: [
        { en: 'Read a simple diagram', fr: 'Lire un schéma simple' },
        { en: 'Use LEDs, buttons and sensors', fr: 'Utiliser LED, boutons et capteurs' },
        { en: 'Build a circuit safely', fr: 'Monter un circuit en toute sécurité' },
        { en: 'Measure and test', fr: 'Mesurer et tester' },
        { en: 'Complete a mini project', fr: 'Réaliser un mini-projet' },
      ],
    },
    {
      slug: 'impression-design-3d-10-13',
      title: { en: '3D Printing & Design', fr: 'Impression et design 3D' },
      icon: 'Printer',
      color: '#ff8c42',
      description: {
        en: 'From sketch to physical object. Kids learn 3D modeling basics and watch their designs come to life on a 3D printer.',
        fr: "Du croquis à l'objet réel. Les enfants apprennent les bases de la modélisation 3D et voient leurs créations prendre vie sur une imprimante 3D.",
      },
      sessions: 8,
      price: 0,
      ageGroupSlug: '10-13',
      category: { en: "Design", fr: "Design" },
      summary: {
        en: "From sketch to physical object, with a 3D printer.",
        fr: "Du croquis à l’objet réel, grâce à l’impression 3D.",
      },
      outcome: {
        en: 'Your child models their own object in 3D and prints it, from the first sketch to the finished piece.',
        fr: "Votre enfant modélise son propre objet en 3D et l'imprime, du premier croquis à la pièce finie.",
      },
      tools: [],
      tagline: { en: 'Design real products and give them a life.', fr: 'Concevoir de vrais produits et leur donner vie.' },
      highlights: [
        {
          icon: 'Pencil',
          title: { en: 'Sketch', fr: 'Dessiner' },
          text: { en: 'Imagine their object', fr: 'Imaginer son objet' },
        },
        {
          icon: 'Box',
          title: { en: 'Model', fr: 'Modéliser' },
          text: { en: 'Create it in 3D on screen', fr: "Le créer en 3D à l'écran" },
        },
        {
          icon: 'Printer',
          title: { en: 'Print', fr: 'Imprimer' },
          text: { en: 'Watch it come out of the printer', fr: "Le voir sortir de l'imprimante" },
        },
      ],
      skills: [
        { en: 'Sketch an idea', fr: 'Dessiner une idée' },
        { en: 'Model in 3D', fr: 'Modéliser en 3D' },
        { en: 'Take precise measurements', fr: 'Prendre des mesures précises' },
        { en: 'Prepare a print', fr: 'Préparer une impression' },
        { en: 'Improve their object', fr: 'Améliorer son objet' },
      ],
    },
    {
      slug: 'python-14-18',
      title: { en: 'Python', fr: 'Python' },
      icon: 'Terminal',
      color: '#0b8793',
      description: {
        en: 'A deeper dive into real-world programming with Python: scripting, logic and small projects that prepare teens for serious coding.',
        fr: 'Une immersion plus poussée dans la programmation réelle avec Python : scripts, logique et petits projets qui préparent les adolescents à coder sérieusement.',
      },
      sessions: 12,
      price: 0,
      ageGroupSlug: '14-18',
      category: { en: "Code", fr: "Code" },
      summary: {
        en: "Real-world programming with scripts and small projects.",
        fr: "Programmer pour de vrai avec des scripts et des petits projets.",
      },
      outcome: {
        en: 'Your child writes real Python programs: scripts, small games and tools that solve everyday problems.',
        fr: 'Votre enfant écrit de vrais programmes en Python : scripts, petits jeux et outils qui résolvent des problèmes du quotidien.',
      },
      tools: ['Python'],
      tagline: { en: 'Code like a pro... *with Python.*', fr: 'Coder comme un pro... *avec Python.*' },
      highlights: [
        {
          icon: 'Terminal',
          title: { en: 'Write', fr: 'Écrire' },
          text: { en: 'Real Python scripts', fr: 'De vrais scripts Python' },
        },
        {
          icon: 'Puzzle',
          title: { en: 'Solve', fr: 'Résoudre' },
          text: { en: 'Real-world problems', fr: 'Des problèmes concrets' },
        },
        {
          icon: 'Rocket',
          title: { en: 'Build', fr: 'Construire' },
          text: { en: 'Games and useful tools', fr: 'Jeux et outils utiles' },
        },
      ],
      skills: [
        { en: 'Master Python basics', fr: 'Maîtriser les bases de Python' },
        { en: 'Use variables, loops and functions', fr: 'Utiliser variables, boucles et fonctions' },
        { en: 'Work with data', fr: 'Manipuler des données' },
        { en: 'Debug efficiently', fr: 'Déboguer efficacement' },
        { en: 'Complete a full project', fr: 'Mener un projet complet' },
      ],
    },
  ]),
  ageGroups: [
    {
      slug: '4-5',
      label: { en: '4-5 years', fr: '4-5 ans' },
      description: {
        en: 'First steps into discovery: playing with emotions, ideas, structures and simple robots in a fun, guided way.',
        fr: 'Premiers pas vers la découverte : jouer avec les émotions, les idées, les structures et de petits robots, de façon ludique et encadrée.',
      },
      icon: 'Baby',
      image: '/age/4-5.jpg',
      minAge: 4,
      maxAge: 5,
      stage: { en: 'Station 1 · Discover', fr: 'Station 1 · Discover' },
      color: '#8b6cff',
      singlePage: true,
      page: {
        heading: { en: "Explore technology *through play*", fr: "Explorer la technologie *en jouant*" },
        intro: { en: "Emotional intelligence games and tech discovery: two playful programmes on one page.", fr: "Jeux d'intelligence émotionnelle et découverte de la technologie : deux programmes ludiques sur une seule page." },
        videoTitle: { en: '', fr: '' },
        videoSubtitle: { en: '', fr: '' },
      },
    },
    {
      slug: '6-9',
      label: { en: '6-9 years', fr: '6-9 ans' },
      description: {
        en: 'Robotics, coding and entrepreneurship basics introduced through hands-on, playful projects.',
        fr: "Les bases de la robotique, de la programmation et de l'entrepreneuriat, à travers des projets pratiques et ludiques.",
      },
      icon: 'Puzzle',
      image: '/age/6-9.jpg',
      minAge: 6,
      maxAge: 9,
      stage: { en: 'Station 2 · Create', fr: 'Station 2 · Create' },
      color: '#2f6fe8',
      singlePage: true,
      page: {
        heading: { en: "Invent, code and create *their own projects*", fr: "Inventer, coder et créer *leurs propres projets*" },
        intro: {
          en: 'At this age, our goal is to build a strong foundation. We help each child become confident, speak up, think for themselves and find their place in a group. Using pedagogical tools, every activity is built around solving real problems, so they want to try, share their ideas and work with others.',
          fr: "À cet âge, notre objectif est de construire des bases solides. Nous aidons chaque enfant à prendre confiance, à s'exprimer, à réfléchir par lui-même et à trouver sa place dans un groupe. Grâce à des outils pédagogiques, chaque activité s'appuie sur la résolution de vrais problèmes, pour lui donner envie d'essayer, de partager ses idées et de travailler avec les autres.",
        },
        videoTitle: { en: '', fr: '' },
        videoSubtitle: { en: '', fr: '' },
      },
    },
    {
      slug: '10-13',
      label: { en: '10-14 years', fr: '10-14 ans' },
      description: {
        en: 'Deeper dives into electronics, 3D design and programming to build real, working projects.',
        fr: "Approfondissement de l'électronique, du design 3D et de la programmation pour construire de vrais projets fonctionnels.",
      },
      icon: 'Cpu',
      image: '/age/10-13.png',
      minAge: 10,
      maxAge: 14,
      stage: { en: 'Station 3 · Engineer', fr: 'Station 3 · Engineer' },
      color: '#e2701c',
      singlePage: true,
      page: {
        heading: {
          en: 'Your child is ready for *real engineering*',
          fr: 'Votre enfant est prêt à devenir *un véritable ingénieur*',
        },
        intro: {
          en: 'Over three years and three levels, your child steps into a full engineering adventure. They learn to code by bringing robots to life, with equipment chosen to make programming fun. They move from beginner to industrial tools in 3D design, explore artificial intelligence and wire their own electronic projects. Along the way, they grow the confidence to work in a team, share their ideas and solve problems on their own.',
          fr: 'En trois ans et trois niveaux, votre enfant se lance dans une grande aventure d’ingénierie. Il apprend à coder en donnant vie à des robots, avec du matériel choisi pour rendre la programmation ludique. En conception 3D, il passe des outils pour débutants aux outils industriels, explore l’intelligence artificielle et câble ses propres projets électroniques. Au fil du parcours, il prend confiance pour travailler en équipe, partager ses idées et résoudre des problèmes en autonomie.',
        },
        videoTitle: { en: 'Amal Bouaziz · Coach', fr: 'Amal Bouaziz · Coach' },
        videoSubtitle: { en: 'Robotics programme walkthrough', fr: 'Présentation du programme de robotique' },
      },
    },
    {
      slug: '14-18',
      label: { en: '14-18 years', fr: '14-18 ans' },
      description: {
        en: 'Advanced Python, robotics and entrepreneurship to prepare teens for real-world challenges.',
        fr: 'Python avancé, robotique et entrepreneuriat pour préparer les adolescents aux défis du monde réel.',
      },
      icon: 'GraduationCap',
      image: '/age/14-18.png',
      minAge: 14,
      maxAge: 18,
      stage: { en: 'Station 4 · Lead', fr: 'Station 4 · Lead' },
      color: '#0f9a8c',
      singlePage: true,
      page: {
        heading: { en: "Lead projects that make *a real impact*", fr: "Mener des projets qui ont *un vrai impact*" },
        intro: { en: "Robotics, Python and entrepreneurship: three advanced programmes on one page.", fr: "Robotique, Python et entrepreneuriat : trois programmes avancés sur une seule page." },
        videoTitle: { en: '', fr: '' },
        videoSubtitle: { en: '', fr: '' },
      },
    },
  ],
  news: [],
  calendarEvents: [],
  classFormat: { sessionHours: 2, maxGroupSize: 12 },
  familyDiscountPercent: 5,
  summerSchool: {
    enabled: false,
    startDate: '2027-06-15',
    endDate: '2027-08-30',
    familyDiscountPercent: 5,
    intro: {
      en: 'Our main objective this summer is to help children develop both hard and soft skills through an effective hands-on learning approach. Children will not only learn how to build and program, but also how to solve problems, work in teams, communicate their ideas, and think creatively. By the end of the session, each child will complete a project and present it confidently in front of their parents.',
      fr: "Notre objectif principal cet été est d'aider les enfants à développer des compétences techniques et humaines grâce à une approche pratique et efficace. Les enfants n'apprendront pas seulement à construire et à programmer, mais aussi à résoudre des problèmes, à travailler en équipe, à communiquer leurs idées et à faire preuve de créativité. À la fin de la session, chaque enfant réalisera un projet et le présentera avec assurance devant ses parents.",
    },
    closingNote: {
      en: "The last session ends with a final ceremony to celebrate the children's achievements.",
      fr: 'La dernière séance se termine par une cérémonie finale pour célébrer les réussites des enfants.',
    },
  },
  holidayCamp: DEFAULT_HOLIDAY_CAMP,
  contentRevision: CONTENT_REVISION,
};

// One-time updates to content already saved in the database, applied when it
// is read; the next save from the admin stores the result with the new
// revision, and they never run again.
//  1 (December 2026): the Courses page redesign (new story, the path section
//    gone), the age groups renamed to stations, no red course colours.
function migrate(raw: Partial<SiteContent>): Partial<SiteContent> {
  const revision = typeof raw.contentRevision === 'number' ? raw.contentRevision : 0;
  if (revision >= CONTENT_REVISION) return raw;
  const next: Partial<SiteContent> = { ...raw };

  if (revision < 1) {
    if (raw.coursesStory) {
      const saved = raw.coursesStory as Partial<CoursesStoryContent>;
      // The heading over the age group carousel did not change: keep it
      next.coursesStory = {
        ...DEFAULT_CONTENT.coursesStory,
        pickHeading: toLocalized(saved.pickHeading, DEFAULT_CONTENT.coursesStory.pickHeading),
        pickIntro: toLocalized(saved.pickIntro, DEFAULT_CONTENT.coursesStory.pickIntro),
      };
    }
    if (Array.isArray(raw.ageGroups)) {
      next.ageGroups = raw.ageGroups.map((g: any) => {
        const fallback = DEFAULT_CONTENT.ageGroups.find((d) => d.slug === g.slug);
        const stage = toLocalized(g.stage, { en: '', fr: '' });
        // Renamed only where the old name was never changed from the admin
        return fallback && (!stage.en || OLD_STAGE_NAMES.includes(stage.en)) ? { ...g, stage: fallback.stage } : g;
      });
    }
    if (Array.isArray(raw.courses)) {
      next.courses = raw.courses.map((c: any) =>
        RED_COURSE_COLORS.includes(String(c.color ?? '').toLowerCase()) ? { ...c, color: VIOLET } : c,
      );
    }
  }

  if (revision < 2) {
    // Every age group of the site moves to the one-page layout (10-13 had
    // it already); one added from the admin keeps its own setting
    const groups = next.ageGroups ?? raw.ageGroups;
    if (Array.isArray(groups)) {
      next.ageGroups = groups.map((g: any) => {
        const fallback = DEFAULT_CONTENT.ageGroups.find((d) => d.slug === g.slug);
        if (!fallback) return g;
        // The page heading and intro written before, where never changed
        // from the admin, give way to the new ones
        const page = { ...(g.page ?? {}) };
        for (const key of ['heading', 'intro'] as const) {
          const saved = toLocalized(page[key], { en: '', fr: '' });
          if (!saved.en || EARLIER_PAGE_TEXTS.includes(saved.en)) page[key] = fallback.page[key];
        }
        return { ...g, singlePage: true, page };
      });
    }
  }

  if (revision < 3) {
    const engineer = DEFAULT_CONTENT.ageGroups.find((g) => g.slug === '10-13')!;
    const previous = {
      heading: 'Build real projects that actually *work*',
      intro: 'Robotics, coding, electronics, 3D design and entrepreneurship: five hands-on programmes on one page.',
    };
    next.ageGroups = (next.ageGroups ?? raw.ageGroups)?.map((group) => {
      if (group.slug !== engineer.slug) return group;
      const page = { ...group.page };
      for (const key of ['heading', 'intro'] as const) {
        const saved = toLocalized(page[key], engineer.page[key]);
        if (saved.en === previous[key]) page[key] = engineer.page[key];
      }
      const oldRange = group.minAge === 10 && group.maxAge === 13;
      return {
        ...group,
        page,
        label: toLocalized(group.label, engineer.label).en === '10-13 years' ? engineer.label : group.label,
        maxAge: oldRange ? engineer.maxAge : group.maxAge,
      };
    });
  }

  if (revision < 4) {
    // The December brief replaces the Station 2 introduction and the shared
    // course and trial copy. Preserve each station's heading and the saved courses.
    const intro = DEFAULT_CONTENT.ageGroups.find((group) => group.slug === '6-9')!.page.intro;
    next.ageGroups = (next.ageGroups ?? raw.ageGroups)?.map((group) =>
      group.slug === '6-9' ? { ...group, page: { ...group.page, intro } } : group,
    );
    const shared = DEFAULT_CONTENT.stationPage;
    next.stationPage = {
      ...shared,
      ...raw.stationPage,
      coursesIntro: shared.coursesIntro,
      ctaHeading: shared.ctaHeading,
      ctaText: shared.ctaText,
    };
  }

  next.contentRevision = CONTENT_REVISION;
  return next;
}

// `data/content.json` may still hold plain strings for fields that used to be
// English-only, from before French support existed — normalize those into
// { en, fr } on read (using the English text as a placeholder French value
// until an admin translates it) instead of crashing or silently dropping data.
function toLocalized(value: unknown, fallback: LocalizedString): LocalizedString {
  if (typeof value === 'string') return { en: value, fr: value };
  if (value && typeof value === 'object' && 'en' in value) {
    const v = value as Partial<LocalizedString>;
    return { en: v.en ?? fallback.en, fr: v.fr || v.en || fallback.fr };
  }
  return fallback;
}

function normalize(saved: Partial<SiteContent>): SiteContent {
  const raw = migrate(saved);
  const merged = { ...DEFAULT_CONTENT, ...raw };

  const stats: StatEntry[] = (raw.stats ?? DEFAULT_CONTENT.stats).map((s: any) => ({
    value: s.value,
    label: toLocalized(s.label, { en: '', fr: '' }),
  }));

  const timeline: TimelineEntry[] = (raw.timeline ?? DEFAULT_CONTENT.timeline).map((t: any) => ({
    date: toLocalized(t.date, { en: '', fr: '' }),
    title: toLocalized(t.title, { en: '', fr: '' }),
    logo: Boolean(t.logo),
    summary: toLocalized(t.summary, { en: '', fr: '' }),
    facebookUrl: t.facebookUrl || undefined,
  }));

  const timelineIntro = {
    heading: toLocalized(raw.timelineIntro?.heading, DEFAULT_CONTENT.timelineIntro.heading),
    intro: toLocalized(raw.timelineIntro?.intro, DEFAULT_CONTENT.timelineIntro.intro),
  };

  const courses: CourseEntry[] = (raw.courses ?? DEFAULT_CONTENT.courses).map((c: any) => ({
    ...c,
    color: RED_COURSE_COLORS.includes(String(c.color).toLowerCase()) ? VIOLET : c.color,
    title: toLocalized(c.title, { en: '', fr: '' }),
    description: toLocalized(c.description, { en: '', fr: '' }),
    // Courses saved before these existed start from the default wording; once
    // saved, an empty value stays empty
    category: c.category
      ? toLocalized(c.category, { en: '', fr: '' })
      : (DEFAULT_CONTENT.courses.find((d) => d.slug === c.slug)?.category ?? { en: '', fr: '' }),
    summary: c.summary
      ? toLocalized(c.summary, { en: '', fr: '' })
      : (DEFAULT_CONTENT.courses.find((d) => d.slug === c.slug)?.summary ?? { en: '', fr: '' }),
    sessionHours: typeof c.sessionHours === 'number' && c.sessionHours > 0 ? c.sessionHours : undefined,
    videoFile: typeof c.videoFile === 'string' && c.videoFile ? c.videoFile : undefined,
    videoPoster: typeof c.videoPoster === 'string' && c.videoPoster ? c.videoPoster : undefined,
    videoPortrait: c.videoPortrait === true ? true : undefined,
    tagline: toLocalized(c.tagline, { en: '', fr: '' }),
    highlights: Array.isArray(c.highlights)
      ? c.highlights.map((h: any) => ({
          icon: String(h.icon ?? 'Lightbulb'),
          title: toLocalized(h.title, { en: '', fr: '' }),
          text: toLocalized(h.text, { en: '', fr: '' }),
        }))
      : [],
    outcome: toLocalized(c.outcome, { en: '', fr: '' }),
    skills: Array.isArray(c.skills) ? c.skills.map((s: any) => toLocalized(s, { en: '', fr: '' })) : [],
    technologies: Array.isArray(c.technologies)
      ? c.technologies.map((tag: unknown) => toLocalized(tag, { en: '', fr: '' }))
      : defaultTechnologies(c.slug),
    tools: Array.isArray(c.tools) ? c.tools.map(String).filter(Boolean) : [],
    // Same as category/summary: courses saved before these existed pick up
    // the default wording
    seoTitle: c.seoTitle
      ? toLocalized(c.seoTitle, { en: '', fr: '' })
      : (DEFAULT_SEO[c.slug]?.title ?? { en: '', fr: '' }),
    seoDescription: c.seoDescription
      ? toLocalized(c.seoDescription, { en: '', fr: '' })
      : (DEFAULT_SEO[c.slug]?.description ?? { en: '', fr: '' }),
    summer: c.summer === true ? true : undefined,
  }));

  const ageGroups: AgeGroupEntry[] = (raw.ageGroups ?? DEFAULT_CONTENT.ageGroups).map((g: any) => {
    const label = toLocalized(g.label, { en: '', fr: '' });
    // Groups saved before age ranges existed: read the range off the label
    const parsed = parseAgeRange(label.en) ?? parseAgeRange(String(g.slug ?? ''));
    // Groups saved before their page existed start from the default wording
    // of the group with the same slug
    const fallback = DEFAULT_CONTENT.ageGroups.find((d) => d.slug === g.slug);
    const empty = { en: '', fr: '' };
    const pageText = (key: 'heading' | 'intro' | 'videoTitle' | 'videoSubtitle') => toLocalized(g.page?.[key], fallback?.page[key] ?? empty);
    return {
      ...g,
      label,
      description: toLocalized(g.description, { en: '', fr: '' }),
      minAge: typeof g.minAge === 'number' ? g.minAge : (parsed?.minAge ?? null),
      maxAge: typeof g.maxAge === 'number' ? g.maxAge : (parsed?.maxAge ?? null),
      stage: toLocalized(g.stage, { en: '', fr: '' }),
      color: typeof g.color === 'string' && HEX_COLOR.test(g.color) && !RED_COURSE_COLORS.includes(g.color.toLowerCase())
        ? g.color
        : fallback?.color ?? '#3d7fff',
      singlePage: typeof g.singlePage === 'boolean' ? g.singlePage : (fallback?.singlePage ?? false),
      page: {
        heading: pageText('heading'),
        intro: pageText('intro'),
        videoTitle: pageText('videoTitle'),
        videoSubtitle: pageText('videoSubtitle'),
        videoFile: typeof g.page?.videoFile === 'string' && g.page.videoFile ? g.page.videoFile : undefined,
        videoPoster: typeof g.page?.videoPoster === 'string' && g.page.videoPoster ? g.page.videoPoster : undefined,
      },
    };
  });

  const rawFormat: Partial<ClassFormat> = raw.classFormat ?? {};
  const defaultFormat = DEFAULT_CONTENT.classFormat;
  const positive = (value: unknown, fallback: number) =>
    typeof value === 'number' && value > 0 ? value : fallback;
  const classFormat: ClassFormat = {
    sessionHours: positive(rawFormat.sessionHours, defaultFormat.sessionHours),
    maxGroupSize: positive(rawFormat.maxGroupSize, defaultFormat.maxGroupSize),
  };

  const familyDiscountPercent =
    typeof raw.familyDiscountPercent === 'number' && raw.familyDiscountPercent >= 0 && raw.familyDiscountPercent <= 100
      ? raw.familyDiscountPercent
      : DEFAULT_CONTENT.familyDiscountPercent;

  const news: NewsPost[] = (raw.news ?? DEFAULT_CONTENT.news).map((n: any) => ({
    ...n,
    targetAgeGroups: Array.isArray(n.targetAgeGroups) ? n.targetAgeGroups : [],
    targetCourses: Array.isArray(n.targetCourses) ? n.targetCourses : [],
  }));

  const calendarEvents: CalendarEvent[] = (raw.calendarEvents ?? DEFAULT_CONTENT.calendarEvents).map((e: any) => ({
    ...e,
    targetAgeGroups: Array.isArray(e.targetAgeGroups) ? e.targetAgeGroups : [],
    targetCourses: Array.isArray(e.targetCourses) ? e.targetCourses : [],
  }));

  const rawSummer: Partial<SummerSchoolSettings> = raw.summerSchool ?? {};
  const defaultSummer = DEFAULT_CONTENT.summerSchool;
  const isoDate = (value: unknown, fallback: string) =>
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallback;
  const summerSchool: SummerSchoolSettings = {
    enabled: rawSummer.enabled === true,
    startDate: isoDate(rawSummer.startDate, defaultSummer.startDate),
    endDate: isoDate(rawSummer.endDate, defaultSummer.endDate),
    familyDiscountPercent:
      typeof rawSummer.familyDiscountPercent === 'number' && rawSummer.familyDiscountPercent >= 0 && rawSummer.familyDiscountPercent <= 100
        ? rawSummer.familyDiscountPercent
        : defaultSummer.familyDiscountPercent,
    intro: toLocalized(rawSummer.intro, defaultSummer.intro),
    closingNote: toLocalized(rawSummer.closingNote, defaultSummer.closingNote),
  };

  const rawHero: Partial<HeroVideo> = raw.heroVideo ?? {};
  const heroVideo: HeroVideo = {
    src: typeof rawHero.src === 'string' && rawHero.src ? rawHero.src : DEFAULT_CONTENT.heroVideo.src,
    poster: typeof rawHero.poster === 'string' ? rawHero.poster : DEFAULT_CONTENT.heroVideo.poster,
  };

  const rawHeroText: Partial<HeroText> = raw.heroText ?? {};
  const heroText: HeroText = {
    headline: toLocalized(rawHeroText.headline, DEFAULT_CONTENT.heroText.headline),
    lead: toLocalized(rawHeroText.lead, DEFAULT_CONTENT.heroText.lead),
  };

  const rawPrograms: Partial<Record<ProgramKey, Partial<ProgramCard>>> = raw.programs ?? {};
  const programs = Object.fromEntries(
    PROGRAM_KEYS.map((key) => [
      key,
      {
        title: toLocalized(rawPrograms[key]?.title, DEFAULT_CONTENT.programs[key].title),
        subtitle: toLocalized(rawPrograms[key]?.subtitle, DEFAULT_CONTENT.programs[key].subtitle),
        body: toLocalized(rawPrograms[key]?.body, DEFAULT_CONTENT.programs[key].body),
        badge: toLocalized(rawPrograms[key]?.badge, DEFAULT_CONTENT.programs[key].badge),
        detailsLabel: toLocalized(rawPrograms[key]?.detailsLabel, DEFAULT_CONTENT.programs[key].detailsLabel),
        details: toLocalized(rawPrograms[key]?.details, DEFAULT_CONTENT.programs[key].details),
        image:
          typeof rawPrograms[key]?.image === 'string' && rawPrograms[key]?.image
            ? rawPrograms[key]!.image!
            : DEFAULT_CONTENT.programs[key].image,
      },
    ])
  ) as Record<ProgramKey, ProgramCard>;

  // Saved before the section's text and WhatsApp number were editable, so
  // those fall back to the defaults one by one
  const rawContact: Partial<ContactContent> = raw.contact ?? {};
  const defaultContact = DEFAULT_CONTENT.contact;
  const contact: ContactContent = {
    ...defaultContact,
    ...rawContact,
    whatsapp: typeof rawContact.whatsapp === 'string' ? rawContact.whatsapp : defaultContact.whatsapp,
    address: {
      ...defaultContact.address,
      ...(rawContact.address && typeof rawContact.address === 'object' ? rawContact.address : {}),
    },
    hours: defaultContact.hours.map((fallback, i) => {
      if (!Array.isArray(rawContact.hours)) return fallback;
      const day = rawContact.hours[i];
      const time = (value: unknown) => (typeof value === 'string' && /^\d{2}:\d{2}$/.test(value) ? value : '');
      return { opens: time(day?.opens), closes: time(day?.closes) };
    }),
    heading: toLocalized(rawContact.heading, defaultContact.heading),
    headingAccent: toLocalized(rawContact.headingAccent, defaultContact.headingAccent),
    intro: toLocalized(rawContact.intro, defaultContact.intro),
    highlights: defaultContact.highlights.map((fallback, i) =>
      toLocalized(Array.isArray(rawContact.highlights) ? rawContact.highlights[i] : undefined, fallback),
    ),
    cardTitle: toLocalized(rawContact.cardTitle, defaultContact.cardTitle),
    cardText: toLocalized(rawContact.cardText, defaultContact.cardText),
  };

  // Falls back to the default questions only when none were ever saved, so
  // an admin can still remove them all
  const rawFaq: Partial<FaqContent> = raw.faq ?? {};
  const faq: FaqContent = {
    heading: toLocalized(rawFaq.heading, DEFAULT_CONTENT.faq.heading),
    headingAccent: toLocalized(rawFaq.headingAccent, DEFAULT_CONTENT.faq.headingAccent),
    items: Array.isArray(rawFaq.items)
      ? rawFaq.items.map((item) => ({
          question: toLocalized(item.question, { en: '', fr: '' }),
          answer: toLocalized(item.answer, { en: '', fr: '' }),
          showPreinscriptionButton: item.showPreinscriptionButton === true,
        }))
      : DEFAULT_CONTENT.faq.items,
  };

  const rawMethod: Partial<MethodContent> = raw.method ?? {};
  const method: MethodContent = {
    heading: toLocalized(rawMethod.heading, DEFAULT_CONTENT.method.heading),
    intro: toLocalized(rawMethod.intro, DEFAULT_CONTENT.method.intro),
    steps: DEFAULT_CONTENT.method.steps.map((fallback, i) => ({
      title: toLocalized(rawMethod.steps?.[i]?.title, fallback.title),
      body: toLocalized(rawMethod.steps?.[i]?.body, fallback.body),
    })),
  };

  const rawStory: Partial<CoursesStoryContent> = raw.coursesStory ?? {};
  const ds = DEFAULT_CONTENT.coursesStory;
  const storyText = (key: CoursesStoryTextKey) => toLocalized(rawStory[key], ds[key]);
  const storyPoints = (key: 'problems' | 'answers' | 'visions') =>
    ds[key].map((fallback, i) => ({
      title: toLocalized(rawStory[key]?.[i]?.title, fallback.title),
      body: toLocalized(rawStory[key]?.[i]?.body, fallback.body),
    }));
  const coursesStory: CoursesStoryContent = {
    ...(Object.fromEntries(COURSES_STORY_TEXT_KEYS.map((key) => [key, storyText(key)])) as Pick<CoursesStoryContent, CoursesStoryTextKey>),
    problems: storyPoints('problems'),
    answers: storyPoints('answers'),
    visions: storyPoints('visions'),
    problemImage: typeof rawStory.problemImage === 'string' ? rawStory.problemImage : ds.problemImage,
    problemTags: ds.problemTags.map((fallback, i) => toLocalized(rawStory.problemTags?.[i], fallback)),
  };

  const rawStation: Partial<StationPageContent> = raw.stationPage ?? {};
  const dsp = DEFAULT_CONTENT.stationPage;
  const stationPage: StationPageContent = {
    ...(Object.fromEntries(STATION_PAGE_TEXT_KEYS.map((key) => [key, toLocalized(rawStation[key], dsp[key])])) as Pick<
      StationPageContent,
      StationPageTextKey
    >),
  };

  const footer = { tagline: toLocalized(raw.footer?.tagline, DEFAULT_CONTENT.footer.tagline) };

  // Never saved: the default ID. Saved empty (or invalid): tracking is off
  const analytics = {
    gaMeasurementId: raw.analytics ? normalizeGaId(raw.analytics.gaMeasurementId) : DEFAULT_CONTENT.analytics.gaMeasurementId,
  };

  // Each list falls back to the defaults only when it was never saved, so an
  // admin can still empty it
  const rawPalmares: Partial<PalmaresContent> = raw.palmares ?? {};
  const dp = DEFAULT_PALMARES;
  const loc = (value: unknown) => toLocalized(value, { en: '', fr: '' });
  const str = (value: unknown) => (typeof value === 'string' ? value : '');
  const palmares: PalmaresContent = {
    seoTitle: toLocalized(rawPalmares.seoTitle, dp.seoTitle),
    seoDescription: toLocalized(rawPalmares.seoDescription, dp.seoDescription),
    heading: toLocalized(rawPalmares.heading, dp.heading),
    intro: toLocalized(rawPalmares.intro, dp.intro),
    // Saved before the hero had photos: the defaults. Saved empty: no photos
    heroPhotos: Array.isArray(rawPalmares.heroPhotos)
      ? rawPalmares.heroPhotos.filter((src): src is string => typeof src === 'string' && src !== '')
      : dp.heroPhotos,
    heroCaptionTitle: toLocalized(rawPalmares.heroCaptionTitle, dp.heroCaptionTitle),
    heroCaptionText: toLocalized(rawPalmares.heroCaptionText, dp.heroCaptionText),
    awardsEyebrow: toLocalized(rawPalmares.awardsEyebrow, dp.awardsEyebrow),
    awardsHeading: toLocalized(rawPalmares.awardsHeading, dp.awardsHeading),
    awardsIntro: toLocalized(rawPalmares.awardsIntro, dp.awardsIntro),
    competitions: Array.isArray(rawPalmares.competitions)
      ? rawPalmares.competitions.map((c: any) => ({
          title: loc(c.title),
          intro: loc(c.intro),
          awards: Array.isArray(c.awards) ? c.awards.map(loc) : [],
          image: str(c.image),
          imageAlt: loc(c.imageAlt),
        }))
      : dp.competitions,
    videosHeading: toLocalized(rawPalmares.videosHeading, dp.videosHeading),
    videos: Array.isArray(rawPalmares.videos)
      ? rawPalmares.videos.map((v: any) => ({
          title: loc(v.title),
          highlight: loc(v.highlight),
          description: loc(v.description),
          url: str(v.url),
          image: str(v.image),
        }))
      : dp.videos,
    mediaHeading: toLocalized(rawPalmares.mediaHeading, dp.mediaHeading),
    mediaIntro: toLocalized(rawPalmares.mediaIntro, dp.mediaIntro),
    media: Array.isArray(rawPalmares.media)
      ? rawPalmares.media.map((m: any) => {
          // Saved before media had pictures: take the default one for the
          // same link
          const fallback = typeof m.image === 'string' ? null : dp.media.find((d) => d.url === m.url);
          return {
            name: loc(m.name),
            // Saved before badges existed: the default label for the same link
            badge: m.badge ? loc(m.badge) : (dp.media.find((d) => d.url === m.url)?.badge ?? { en: '', fr: '' }),
            description: loc(m.description),
            url: str(m.url),
            image: fallback ? fallback.image : str(m.image),
            logo: fallback ? fallback.logo : m.logo === true,
          };
        })
      : dp.media,
    statsHeading: toLocalized(rawPalmares.statsHeading, dp.statsHeading),
    stats: Array.isArray(rawPalmares.stats)
      ? rawPalmares.stats.map((s: any) => ({ value: Number(s.value) || 0, label: loc(s.label) }))
      : dp.stats,
    photos: Array.isArray(rawPalmares.photos)
      ? rawPalmares.photos.filter((p: any) => str(p?.src)).map((p: any) => ({ src: str(p.src), alt: loc(p.alt) }))
      : dp.photos,
  };

  // The stories fall back to the defaults only when never saved, so an admin
  // can still remove them all
  const rawEvents: Partial<EventsContent> = raw.events ?? {};
  const de = DEFAULT_EVENTS;
  const rawUpcoming: any = rawEvents.upcoming ?? {};
  const events: EventsContent = {
    seoTitle: toLocalized(rawEvents.seoTitle, de.seoTitle),
    seoDescription: toLocalized(rawEvents.seoDescription, de.seoDescription),
    mastheadTitle: toLocalized(rawEvents.mastheadTitle, de.mastheadTitle),
    mastheadTagline: toLocalized(rawEvents.mastheadTagline, de.mastheadTagline),
    intro: toLocalized(rawEvents.intro, de.intro),
    heroImages: Array.isArray(rawEvents.heroImages)
      ? rawEvents.heroImages.filter((src): src is string => typeof src === 'string' && src !== '')
      : de.heroImages,
    upcoming: rawEvents.upcoming
      ? {
          eyebrow: loc(rawUpcoming.eyebrow),
          title: loc(rawUpcoming.title),
          tagline: loc(rawUpcoming.tagline),
          text: loc(rawUpcoming.text),
          dateLabel: loc(rawUpcoming.dateLabel),
          image: str(rawUpcoming.image),
          imageAlt: loc(rawUpcoming.imageAlt),
          facebookUrl: str(rawUpcoming.facebookUrl),
          videoFile: str(rawUpcoming.videoFile),
          poster: str(rawUpcoming.poster),
          portrait: rawUpcoming.portrait !== false,
        }
      : de.upcoming,
    events: Array.isArray(rawEvents.events)
      ? rawEvents.events.map((e: any, i: number) => ({
          id: str(e.id) || `event-${i + 1}`,
          kicker: loc(e.kicker),
          title: loc(e.title),
          date: loc(e.date),
          standfirst: loc(e.standfirst),
          body: loc(e.body),
          speakers: Array.isArray(e.speakers) ? e.speakers.map(loc) : [],
          facebookUrl: str(e.facebookUrl),
          videoFile: str(e.videoFile),
          poster: str(e.poster),
          portrait: e.portrait !== false,
          postUrl: str(e.postUrl),
        }))
      : de.events,
  };

  const rawAbout: Partial<AboutContent> = raw.about ?? {};
  const aboutImages = Array.isArray(rawAbout.images) ? rawAbout.images.filter((src) => typeof src === 'string' && src) : [];
  const about: AboutContent = {
    images: aboutImages.length ? aboutImages : DEFAULT_CONTENT.about.images,
    eyebrow: toLocalized(rawAbout.eyebrow, DEFAULT_CONTENT.about.eyebrow),
    heading: toLocalized(rawAbout.heading, DEFAULT_CONTENT.about.heading),
    story: toLocalized(rawAbout.story, DEFAULT_CONTENT.about.story),
    closing: toLocalized(rawAbout.closing, DEFAULT_CONTENT.about.closing),
    facts: DEFAULT_CONTENT.about.facts.map((fallback, i) => ({
      value: toLocalized(rawAbout.facts?.[i]?.value, fallback.value),
      label: toLocalized(rawAbout.facts?.[i]?.label, fallback.label),
    })),
  };

  return { ...merged, heroVideo, heroText, programs, method, coursesStory, stationPage, contentRevision: CONTENT_REVISION, about, contact, faq, footer, analytics, palmares, events, stats, timeline, timelineIntro, courses, ageGroups, news, calendarEvents, classFormat, familyDiscountPercent, summerSchool, holidayCamp: raw.holidayCamp ? normalizeHolidayCamp(raw.holidayCamp) : DEFAULT_HOLIDAY_CAMP };
}

const CONTENT_ID = 'main';

// One read per request: pages call this from many components and helpers
// while rendering, and they all get the same row.
export const readContent = cache(async (): Promise<SiteContent> => {
  const row = await prisma.siteContent.findUnique({ where: { id: CONTENT_ID } });
  // Merge over defaults so a partially-edited document (or a field added in a
  // later version of this file) never crashes a render with `undefined`.
  return normalize((row?.data ?? DEFAULT_CONTENT) as Partial<SiteContent>);
});

export async function writeContent(content: SiteContent): Promise<void> {
  const data = JSON.parse(JSON.stringify(content));
  await prisma.siteContent.upsert({ where: { id: CONTENT_ID }, create: { id: CONTENT_ID, data }, update: { data } });
}

// Starting point for an empty database: what the site shipped with
export function defaultContent(): SiteContent {
  return normalize(DEFAULT_CONTENT);
}

// For the one-time import of the old data/content.json
export function normalizeContent(raw: unknown): SiteContent {
  return normalize((raw ?? {}) as Partial<SiteContent>);
}

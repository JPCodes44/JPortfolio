import type { IllustrationId } from "./illustrations";

export type PlateSpec = { id: IllustrationId; fig: string; title: string; caption: string };

export type Experience = {
  n: string;
  company: string;
  role: string;
  place: string;
  dates: string;
  /** One line: what was built. */
  line: string;
  /** Headline number, set large. `value` is what a counter animates to. */
  metric: { value: number; prefix?: string; suffix?: string; caption: string };
  bullets: string[];
  plates: PlateSpec[];
  /** The AeroCardia entry is the pinned showcase. */
  showcase?: boolean;
};

export const person = {
  name: "Justin Mak",
  line: "Nanotechnology engineer. Materials, hardware, software.",
  city: "Waterloo, ON",
  timeZone: "America/Toronto",
  email: "j29mak@uwaterloo.ca",
  links: [
    { label: "GitHub", href: "https://github.com/JPCodes44", text: "JPCodes44" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/justin-mak1/", text: "justin-mak1" },
    { label: "TextInk", href: "https://textink.ca/", text: "textink.ca" },
  ],
};

export const facts = [
  { k: "Based", v: "Waterloo, Ontario" },
  { k: "Studying", v: "BASc Nanotechnology Engineering, Nano-Biosystems" },
  { k: "Now", v: "AI/ML Advanced Materials Engineer, GoNano" },
  { k: "Building", v: "TextInk and Olevius" },
];

export const about = [
  "I work where a material, a sensor and a screen meet.",
  "In the last three years that has meant a UV-stable coating for asphalt shingles, a handheld monitor that reads breath, a control panel for a laser, and a web app that writes in your own hand.",
  "I like the part where a measurement becomes something a person can trust.",
];

export const experiences: Experience[] = [
  {
    n: "01",
    company: "GoNano",
    role: "AI/ML Advanced Materials Engineer",
    place: "Delaware, United States",
    dates: "Jul 2026 – Present",
    line: "A clear nanocoating that weathers more slowly, a flow meter that proves it was applied, and the pipeline that sells it.",
    metric: { value: 16, suffix: "×", caption: "qualified leads a week, from 50 to 800" },
    bullets: [
      "Formulated a clear asphalt-shingle nanocoating with a triazine UV absorber and a hindered amine light stabilizer. After 1,500 hours of accelerated weathering, the FTIR carbonyl index rose 25% less than with our existing coating.",
      "Built a Bluetooth flow meter: a CAD-designed enclosure and an ESP32 BLE module that turns turbine pulses into calibrated flow rate and total volume. Timestamped logs raised the share of jobs with verifiable application records from 60% to 90% for insurer review.",
      "Grew qualified leads from 50 to 800 a week with an Apollo and Apify API platform. AI evaluators, benchmarked against held-out gold labels, check research for accuracy and emails for relevance before voice agents qualify prospects by phone.",
    ],
    plates: [
      {
        id: "coatingChart",
        fig: "01",
        title: "Carbonyl index under accelerated weathering",
        caption:
          "Shingle cross-section with the coating as a single line, and the FTIR carbonyl index over 1,500 hours. Curve shapes are schematic; the 25% smaller rise is the measured result.",
      },
      {
        id: "turbineMeter",
        fig: "02",
        title: "Bluetooth turbine flow meter",
        caption:
          "Each blade pass is a pulse. The ESP32 counts pulses, applies the calibration and logs flow rate and total volume with a timestamp.",
      },
      {
        id: "leadPipeline",
        fig: "03",
        title: "Lead pipeline",
        caption:
          "Research, evaluation against gold labels, then a qualifying call. 50 leads a week became 800.",
      },
    ],
  },
  {
    n: "02",
    company: "DiaMonTech",
    role: "Software Engineer",
    place: "Berlin, Germany",
    dates: "May 2025 – Aug 2025",
    line: "The panel a lab uses to drive a quantum cascade laser and read what comes back.",
    metric: { value: 25, suffix: "%", caption: "less time per acquisition iteration" },
    bullets: [
      "Shipped a production signal-acquisition panel in React and TypeScript for DAQ, QCL and PWM, with frequency and stop-criteria controls and a sweep filter on laser signal data, on a Node/Express API. It cut acquisition iteration time by 25%.",
      "Wrote Jest component tests for DAQ controls and experiment management, mocking API and experiment-state hooks to verify start and stop payloads, error handling, filtering, renaming, lazy detail loading and delete confirmation.",
    ],
    plates: [
      {
        id: "laserScope",
        fig: "04",
        title: "Signal acquisition: sweep, filter, PWM",
        caption:
          "A frequency sweep, the same signal after the sweep filter, and the PWM drive beneath it. Schematic.",
      },
    ],
  },
  {
    n: "03",
    company: "AeroCardia",
    role: "Embedded Systems / R&D Engineer",
    place: "Montreal, QC",
    dates: "Jan 2025 – Apr 2025",
    line: "The company's first portable respiratory monitor, and the flow meter inside it.",
    metric: {
      value: 0.01,
      suffix: " g/s",
      caption: "mass-flow resolution, at 5.6% calibration error",
    },
    showcase: true,
    bullets: [
      "Built AeroCardia's first portable respiratory monitoring prototype, integrating CO₂, O₂, PPG/SpO₂ and pressure sensors over Bluetooth to stream cardiopulmonary data from a handheld device in real time.",
      "Engineered and calibrated an air mass-flow meter from Venturi-effect pressure measurements: 0.01 g/s resolution and 5.6% calibration error, validated over 72 tests with a custom 8 L syringe and 468,000 recorded data points.",
      "Programmed four Arduino/C++ sensor drivers across I²C, SPI, UART and analog interfaces to configure mixed-signal hardware and parse device output.",
    ],
    plates: [
      {
        id: "flowScene",
        fig: "05",
        title: "Venturi air mass-flow meter",
        caption:
          "Outline redrawn from the CAD model. The flow field is an illustrative quasi-1D model computed in this page (continuity and Bernoulli), not exported solver output.",
      },
      {
        id: "respMonitor",
        fig: "06",
        title: "Portable respiratory monitor",
        caption:
          "Four sensors on one handheld board, streamed over Bluetooth. Traces are schematic.",
      },
    ],
  },
  {
    n: "04",
    company: "Purolator",
    role: "Data Scientist / Data Analyst",
    place: "Mississauga, ON",
    dates: "Sep 2023 – Apr 2024",
    line: "Finding the late stops, and working out where electric vans could actually go.",
    metric: { value: 3, caption: "data sources joined: Geotab, scanner and route data" },
    bullets: [
      "Automated dispatch exception reports with pandas, joining Geotab, scanner and route data to flag late stops and tracking discrepancies.",
      "Prototyped Gurobi models for EV routing and charging under battery, payload and charger constraints, to find feasible assignments and infrastructure gaps.",
    ],
    plates: [
      {
        id: "routeMap",
        fig: "07",
        title: "EV routing and charging",
        caption: "A route before and after optimisation, with one charging stop. Schematic.",
      },
    ],
  },
];

export type Project = {
  name: string;
  kind: string;
  dates: string;
  body: string;
  href?: string;
  stats: { v: string; k: string }[];
  plate: PlateSpec;
};

export const projects: Project[] = [
  {
    name: "Olevius",
    kind: "Wearable blood pressure monitor · paper in progress",
    dates: "Jan 2026 – Present",
    body: "A wrist-worn blood pressure monitor that uses optical-fiber sensing, signal processing and machine learning to estimate systolic and diastolic trends.",
    stats: [],
    plate: {
      id: "pulseWave",
      fig: "08",
      title: "Pulse waveform at the wrist",
      caption:
        "The pulse wave with its systolic peak, dicrotic notch and diastolic trough. Values shown are illustrative.",
    },
  },
  {
    name: "TextInk",
    kind: "Web app · textink.ca",
    dates: "Live",
    body: "Type anything and it comes out in your own handwriting. Draw your letters once, or use a photo of your writing. I design, build and sell it.",
    href: "https://textink.ca/",
    stats: [
      { v: "110+", k: "users" },
      { v: "10+", k: "paying" },
    ],
    plate: {
      id: "handwriting",
      fig: "09",
      title: "Typed text, written by hand",
      caption: "Typed characters are replaced by pen strokes drawn in order.",
    },
  },
];

/** Chapter (2). Each number gets a screen of its own. */
export const beyond = {
  intro: "Outside the lab I make things for an audience, and then count what happened.",
  stats: [
    { value: 3.4, decimals: 1, suffix: "M", caption: "views on social media in three months" },
    { value: 2, decimals: 0, suffix: "", caption: "UGC brand partnerships" },
    {
      value: 110,
      decimals: 0,
      suffix: "+",
      caption: "people using TextInk, more than 10 of them paying",
    },
  ],
};

export const education = {
  school: "University of Waterloo",
  degree: "BASc, Nanotechnology Engineering",
  detail: "Specialization in Nano-Biosystems",
};

export const skills = [
  { k: "Software", v: "TypeScript, React, Node/Express, REST APIs, Python, SQL, Plotly, Git" },
  {
    k: "Data",
    v: "Signal acquisition, sensor pipelines, diagnostic workflows, pandas, Gurobi, Excel VBA",
  },
  {
    k: "Testing",
    v: "Jest, API mocking, component tests, validation protocols, regression checks",
  },
  {
    k: "Sensing",
    v: "Biomedical sensors, CO₂/O₂/SpO₂, respiratory monitoring, calibration, DAQ, QCL",
  },
  { k: "Hardware", v: "Arduino, ESP32, Bluetooth, I²C, SPI, UART, PWM, CAD" },
];

export const chapters = [
  { id: "top", label: "Intro" },
  { id: "about", label: "About" },
  { id: "work", label: "Work" },
  { id: "projects", label: "Projects" },
  { id: "beyond", label: "Beyond" },
  { id: "contact", label: "Contact" },
] as const;

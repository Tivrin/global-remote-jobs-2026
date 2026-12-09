#!/usr/bin/env node
/**
 * Daily live updater for tivrin/global-remote-jobs-2026
 * Fetches live, verified Remote Worldwide, UAE/GCC, and Global Visa-Sponsored
 * openings from Tivrin's public MCP endpoint (https://tivrin.com/mcp/public),
 * resolves clean canonical https://tivrin.com/jobs/<slug> URLs, and regenerates
 * README.md + data/jobs.json.
 *
 * Zero external dependencies — runs on Node 20+.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MCP_URL = "https://tivrin.com/mcp/public";
const USER_AGENT = "TivrinOpenSourceBoard/1.0 (+https://github.com/Tivrin/global-remote-jobs-2026)";

const MIN_TOTAL_JOBS = Number(process.env.MIN_JOBS || 150);
const RESOLVE_CONCURRENCY = 12;

const CATEGORIES = [
  {
    id: "remote-engineering",
    title: "Remote Worldwide — Engineering, AI & Data",
    anchor: "remote-worldwide--engineering-ai--data",
    blurb: "Work-from-anywhere software, backend, frontend, DevOps, security, AI/ML, and data engineering roles open across borders.",
    target: 55,
    maxPerEmployer: 3,
    mode: "remote-tech",
    queries: [
      { country: "REMOTE", field: "software", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", field: "software", posted_within_days: 60, limit: 25, offset: 25 },
      { country: "REMOTE", field: "frontend", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", field: "devops", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", field: "data-science", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", field: "data-analytics", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", field: "security", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", field: "qa", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", query: "engineer", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", query: "developer", posted_within_days: 60, limit: 25, offset: 0 },
    ],
  },
  {
    id: "remote-product-business",
    title: "Remote Worldwide — Product, Design, Finance & GTM",
    anchor: "remote-worldwide--product-design-finance--gtm",
    blurb: "Remote-first product management, design, marketing, sales, finance, customer success, and operations roles open globally.",
    target: 55,
    maxPerEmployer: 3,
    mode: "remote-all",
    queries: [
      { country: "REMOTE", posted_within_days: 30, limit: 25, offset: 0 },
      { country: "REMOTE", posted_within_days: 30, limit: 25, offset: 25 },
      { country: "REMOTE", posted_within_days: 30, limit: 25, offset: 50 },
      { country: "REMOTE", posted_within_days: 30, limit: 25, offset: 75 },
      { country: "REMOTE", field: "product", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", field: "design", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", field: "finance", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "REMOTE", field: "marketing", posted_within_days: 60, limit: 25, offset: 0 },
    ],
  },
  {
    id: "uae-dubai",
    title: "UAE (Dubai & Abu Dhabi)",
    anchor: "uae-dubai--abu-dhabi",
    blurb: "Verified technology, engineering, finance, consulting, product, and corporate roles across Dubai and Abu Dhabi (expat & visa-eligible).",
    target: 60,
    maxPerEmployer: 3,
    mode: "gcc",
    queries: [
      { country: "AE", field: "software", posted_within_days: 30, limit: 25, offset: 0 },
      { country: "AE", field: "software", posted_within_days: 30, limit: 25, offset: 25 },
      { country: "AE", field: "data-analytics", posted_within_days: 30, limit: 25, offset: 0 },
      { country: "AE", field: "data-science", posted_within_days: 30, limit: 25, offset: 0 },
      { country: "AE", field: "finance", posted_within_days: 30, limit: 25, offset: 0 },
      { country: "AE", field: "accounting", posted_within_days: 30, limit: 25, offset: 0 },
      { country: "AE", field: "product", posted_within_days: 30, limit: 25, offset: 0 },
      { country: "AE", field: "consulting", posted_within_days: 30, limit: 25, offset: 0 },
    ],
  },
  {
    id: "saudi-qatar-gcc",
    title: "Saudi Arabia, Qatar & Wider GCC",
    anchor: "saudi-arabia-qatar--wider-gcc",
    blurb: "Verified tech, engineering, finance, project management, and strategy openings in Riyadh, Jeddah, Doha, Muscat, and Manama.",
    target: 50,
    maxPerEmployer: 3,
    mode: "gcc",
    queries: [
      { country: "SA", field: "software", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "SA", field: "finance", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "SA", field: "consulting", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "SA", field: "mechanical", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "SA", field: "operations", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "QA", field: "software", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "QA", field: "finance", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "QA", field: "operations", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "BH", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "OM", posted_within_days: 60, limit: 25, offset: 0 },
    ],
  },
  {
    id: "global-us-uk-eu-sg",
    title: "International — US, UK, Europe & Singapore",
    anchor: "international--us-uk-europe--singapore",
    blurb: "Verified roles across the United States, United Kingdom, Germany, Singapore, Canada, and Australia — including visa-sponsored openings.",
    target: 50,
    maxPerEmployer: 3,
    mode: "intl",
    queries: [
      { country: "US", field: "software", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "US", posted_within_days: 30, limit: 25, offset: 0 },
      { country: "US", posted_within_days: 30, limit: 25, offset: 25 },
      { country: "GB", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "GB", visa_sponsored: true, posted_within_days: 60, limit: 25, offset: 0 },
      { country: "DE", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "SG", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "CA", posted_within_days: 60, limit: 25, offset: 0 },
      { country: "AU", posted_within_days: 60, limit: 25, offset: 0 },
    ],
  },
];

const JUNK_EMPLOYER_RE =
  /^(confidential|anonymous|unknown|n\/a|none|hiring for|client of|leading\s|reputed\s|candidate experience|hr[\s\-–]+talent|talent acquisition|career\s*portal|apply\s*now|home\s*\|)|\b(recruitment agency|placement services?|manpower|staffing solutions?|20four7va|careerjet|shine\.com|naukri|ewor|jobgether|workers town|jobbasket)\b/i;

const OFF_TOPIC_TITLE_RE =
  /\b(bell attendant|receptionist|housekeeping|steward|waiter|waitress|commis|chef de partie|sous chef|barista|bartender|beautician|beauty consultant|consultant beauty|salon|spa therapist|massage|room attendant|laundry|valet|concierge|f&b attendant|pool attendant|lifeguard|chauffeur|driver|security guard|cleaner|janitor|dishwasher|kitchen helper|butcher|baker|hostess|unpaid|volunteer|co-founder\s*\/\s*c[eiotm]o|gst)\b/i;

const RETAIL_BEAUTY_RE =
  /\b(fragrances? consultant|beauty expert|beauty advisor|counter manager|retail manager|store manager|sales associate|stockroom)\b/i;
const UK_STORE_MISMATCH_RE =
  /\b(london|oxford street|edinburgh|selfridges|john lewis|h beauty|harrods|manchester|birmingham|knightsbridge|covent garden)\b/i;
const GCC_COUNTRIES = new Set(["AE", "SA", "QA", "BH", "OM", "KW"]);
const GCC_CURRENCIES = new Set(["AED", "SAR", "QAR", "BHD", "OMR", "KWD"]);
const INR_PAY_RE = /₹|\blakh\b|\bL\s+a\s+year\b|\bINR\b/i;
const GCC_PAY_RE = /\b(AED|SAR|QAR|BHD|OMR|KWD)\b/i;
const NON_GCC_PAY_RE = /[€$£₹]|\b(EUR|USD|GBP|INR|CAD|AUD|SGD|CHF|SEK|NOK|DKK|PLN)\b/i;

const COUNTRY_ALIASES = new Map([
  ["united arab emirates", "UAE"],
  ["uae", "UAE"],
  ["u.a.e.", "UAE"],
  ["united kingdom", "UK"],
  ["uk", "UK"],
  ["great britain", "UK"],
  ["united states", "USA"],
  ["united states of america", "USA"],
  ["usa", "USA"],
  ["saudi arabia", "KSA"],
  ["ksa", "KSA"],
  ["kingdom of saudi arabia", "KSA"],
  ["remote", "Remote"],
  ["worldwide", "Worldwide"],
]);

const LABEL_TO_CODE = {
  uae: "AE",
  ksa: "SA",
  qatar: "QA",
  bahrain: "BH",
  oman: "OM",
  kuwait: "KW",
  uk: "GB",
  usa: "US",
  germany: "DE",
  singapore: "SG",
  canada: "CA",
  australia: "AU",
  india: "IN",
};

const CODE_TO_LABEL = {
  AE: "UAE",
  SA: "KSA",
  QA: "Qatar",
  BH: "Bahrain",
  OM: "Oman",
  KW: "Kuwait",
  GB: "UK",
  UK: "UK",
  US: "USA",
  DE: "Germany",
  SG: "Singapore",
  CA: "Canada",
  AU: "Australia",
  IN: "India",
};

const COUNTRY_CITIES = {
  AE: ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Al Ain", "Umm Al Quwain"],
  SA: ["Riyadh", "Jeddah", "Dammam", "Khobar", "Al Khobar", "NEOM", "Dhahran", "Jubail", "Mecca", "Medina", "Tabuk", "Yanbu"],
  QA: ["Doha", "Lusail", "Al Wakrah", "Mesaieed"],
  BH: ["Manama", "Muharraq", "Riffa"],
  OM: ["Muscat", "Sohar", "Salalah", "Duqm"],
  KW: ["Kuwait City", "Hawalli", "Salmiya", "Ahmadi"],
  GB: ["London", "Manchester", "Edinburgh", "Birmingham", "Bristol", "Cambridge", "Oxford", "Leeds", "Glasgow", "Belfast", "Milton Keynes", "Stevenage", "Reading", "Sheffield"],
  US: ["New York", "New York City", "San Francisco", "Seattle", "Austin", "Boston", "Chicago", "Los Angeles", "San Jose", "San Mateo", "Palo Alto", "Mountain View", "Atlanta", "Denver", "Dallas", "Washington", "Miami", "San Diego"],
  DE: ["Berlin", "Munich", "Frankfurt", "Hamburg", "Cologne", "Stuttgart", "Dusseldorf", "Düsseldorf"],
  FR: ["Paris", "Lyon", "Marseille", "Toulouse", "Nice"],
  IE: ["Dublin", "Cork", "Galway"],
  NL: ["Amsterdam", "Rotterdam", "Utrecht"],
  ES: ["Madrid", "Barcelona"],
  SG: ["Singapore"],
  CA: ["Toronto", "Vancouver", "Montreal", "Montréal", "Ottawa", "Calgary", "Waterloo"],
  AU: ["Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide", "Canberra"],
  IN: ["Bengaluru", "Bangalore", "Mumbai", "Delhi", "New Delhi", "Gurugram", "Gurgaon", "Noida", "Hyderabad", "Pune", "Chennai", "Kolkata", "Ahmedabad", "Kochi", "Jaipur", "Chandigarh", "Indore"],
};

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeLocationToken(tok) {
  const t = String(tok || "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  return COUNTRY_ALIASES.get(t.toLowerCase()) || t;
}

function inferCityCountry(token) {
  const t = String(token || "").trim();
  if (!t) return null;
  for (const [code, cities] of Object.entries(COUNTRY_CITIES)) {
    if (cities.some((c) => t.toLowerCase() === c.toLowerCase() || new RegExp(`\\b${escapeRegex(c)}\\b`, "i").test(t))) {
      return code;
    }
  }
  return null;
}

function cleanEmployer(raw) {
  if (!raw || typeof raw !== "string") return "";
  let s = raw
    .replace(/^match me resume match\s*\|\s*/i, "")
    .replace(/^jobs?\s+at\s+/i, "")
    .replace(/\s*\|\s*careers?$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > 48) {
    s = s.replace(/\s+(Private Limited|Pvt\.?\s*Ltd\.?|Limited|Inc\.?|LLC|LLP|Corporation|Corp\.?)$/i, "").trim();
  }
  return s;
}

function cleanTitle(raw) {
  if (!raw || typeof raw !== "string") return "";
  let s = raw
    .replace(/\s+/g, " ")
    .replace(/^[\-\|\s]+|[\-\|\s]+$/g, "")
    .trim();
  if (s.length > 76) {
    s = s.slice(0, 73).replace(/\s+\S*$/, "").trim() + "…";
  }
  return s;
}

function cleanLocation(raw, country, workMode) {
  let s = String(raw || "").replace(/\s+/g, " ").trim();
  let cCode = String(country || "").trim().toUpperCase();
  if (cCode === "UK") cCode = "GB";

  const rawParts = s.split(",").map((x) => normalizeLocationToken(x)).filter(Boolean);
  const parts = [];
  const seen = new Set();
  for (const p of rawParts) {
    const key = p.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      parts.push(p);
    }
  }

  if (!parts.length) {
    s = cCode === "REMOTE" ? "Remote, Worldwide" : (CODE_TO_LABEL[cCode] || cCode || "Global");
    if (workMode === "Remote" && !/remote/i.test(s)) return `${s} (Remote)`;
    return s;
  }

  if (!cCode) {
    const lastLower = parts[parts.length - 1].toLowerCase();
    if (LABEL_TO_CODE[lastLower]) cCode = LABEL_TO_CODE[lastLower];
  }

  const targetLabel = CODE_TO_LABEL[cCode] || "";
  const nonMeta = parts.filter((p) => !/^(remote|worldwide|hybrid|global)$/i.test(p));
  const hasRemote = parts.some((p) => /^remote$/i.test(p));
  const hasWorldwide = parts.some((p) => /^worldwide$/i.test(p));

  if (hasRemote && hasWorldwide) {
    return "Remote, Worldwide";
  }

  if (cCode && COUNTRY_CITIES[cCode] && nonMeta.length > 0) {
    const targetCities = COUNTRY_CITIES[cCode];
    const matchedTargetCity = nonMeta.find((p) =>
      targetCities.some((c) => p.toLowerCase() === c.toLowerCase() || new RegExp(`\\b${escapeRegex(c)}\\b`, "i").test(p))
    );
    const foreignCity = nonMeta.find((p) => {
      const inferred = inferCityCountry(p);
      return inferred && inferred !== cCode;
    });

    if (matchedTargetCity && (foreignCity || parts.length > 3 || parts.join(", ").length > 34)) {
      s = targetLabel && matchedTargetCity.toLowerCase() !== targetLabel.toLowerCase()
        ? `${matchedTargetCity}, ${targetLabel}`
        : matchedTargetCity;
      if (hasRemote && !/remote/i.test(s)) s = `Remote, ${s}`;
      if (workMode === "Remote" && !/remote/i.test(s)) return `${s} (Remote)`;
      return s;
    }

    if (!matchedTargetCity && GCC_COUNTRIES.has(cCode)) {
      for (const gcc of GCC_COUNTRIES) {
        const gccMatch = nonMeta.find((p) =>
          COUNTRY_CITIES[gcc].some((c) => p.toLowerCase() === c.toLowerCase() || new RegExp(`\\b${escapeRegex(c)}\\b`, "i").test(p))
        );
        if (gccMatch) {
          const gccLabel = CODE_TO_LABEL[gcc];
          s = gccLabel && gccMatch.toLowerCase() !== gccLabel.toLowerCase() ? `${gccMatch}, ${gccLabel}` : gccMatch;
          if (hasRemote && !/remote/i.test(s)) s = `Remote, ${s}`;
          if (workMode === "Remote" && !/remote/i.test(s)) return `${s} (Remote)`;
          return s;
        }
      }
    }

    if (!matchedTargetCity && foreignCity) {
      return hasRemote || workMode === "Remote" ? "Remote" : "Multi-location";
    }
  }

  if (parts.length > 3) {
    return hasRemote || workMode === "Remote" ? "Remote" : "Multi-location";
  }

  s = parts.join(", ");
  if (s.length > 34) {
    const last = parts[parts.length - 1];
    if (parts.length >= 2 && LABEL_TO_CODE[last.toLowerCase()] && parts[0].length + last.length + 2 <= 34) {
      s = `${parts[0]}, ${last}`;
    } else if (parts.length >= 2) {
      s = "Multi-location";
    } else {
      s = s.slice(0, 31).trim() + "…";
    }
  }
  if (workMode === "Remote" && !/remote/i.test(s)) {
    return `${s} (Remote)`;
  }
  return s;
}

function formatDate(iso) {
  if (!iso || typeof iso !== "string") return "Recent";
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00Z" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function escapeMd(text) {
  return String(text || "")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ")
    .trim();
}

function normalizeKey(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function sanitizePay(job) {
  if (!job || !job.pay || typeof job.pay !== "string") return null;
  let pay = job.pay.replace(/\s+/g, " ").trim();
  if (!pay) return null;

  const country = String(job.country || "").trim().toUpperCase();
  const currency = String(job.currency || "").trim().toUpperCase();
  const isNonIndia = (Boolean(country) && country !== "IN") || job.remote_scope === "remote_worldwide";

  if (isNonIndia && (currency === "INR" || INR_PAY_RE.test(pay))) {
    return null;
  }

  const hasNonGccCurrency =
    (Boolean(currency) && !GCC_CURRENCIES.has(currency)) ||
    (NON_GCC_PAY_RE.test(pay) && !GCC_PAY_RE.test(pay));

  if (/tax-free/i.test(pay) && hasNonGccCurrency) {
    pay = pay
      .replace(/\s*[·•|\-]\s*tax-free\b/gi, "")
      .replace(/\btax-free\s*[·•|\-]?\s*/gi, "")
      .replace(/^[\s·•|\-]+|[\s·•|\-]+$/g, "")
      .trim();
  }

  return pay || null;
}

function formatTags(job) {
  const tags = [];
  if (job.remote_scope === "remote_worldwide") tags.push("Worldwide");
  else if (job.work_mode === "Remote") tags.push("Remote");
  else if (job.work_mode === "Hybrid") tags.push("Hybrid");
  if (job.visa_sponsored) tags.push("Visa");
  const pay = sanitizePay(job);
  if (pay) tags.push(pay);
  return tags.length ? tags.join(" · ") : "See listing";
}

function isAcceptableJob(job) {
  const employer = cleanEmployer(job.employer);
  const title = cleanTitle(job.title);
  if (!employer || employer.length < 2 || employer.length > 60) return false;
  if (!title || title.length < 3) return false;
  if (JUNK_EMPLOYER_RE.test(employer)) return false;
  if (OFF_TOPIC_TITLE_RE.test(title)) return false;
  if (/\bgst\b/i.test(title) || /\bgst\b/i.test(employer)) return false;
  if (RETAIL_BEAUTY_RE.test(title)) return false;
  const cCode = String(job.country || "").trim().toUpperCase();
  if (GCC_COUNTRIES.has(cCode) && UK_STORE_MISMATCH_RE.test(title) && !/\b(dubai|abu dhabi|uae|riyadh|jeddah|saudi|doha|qatar|gcc|mena|middle east)\b/i.test(title)) {
    return false;
  }
  return true;
}

function scoreJob(job) {
  let score = 0;
  const days = typeof job.posted_days_ago === "number" ? job.posted_days_ago : 20;
  score += Math.max(0, 45 - days) * 2;
  if (sanitizePay(job)) score += 28;
  if (job.remote_scope === "remote_worldwide") score += 16;
  if (job.visa_sponsored) score += 10;
  if (/\b(engineer|developer|architect|data|ai|ml|product|designer|analyst|finance|security|devops|sre|cloud|manager|lead)\b/i.test(job.title || "")) {
    score += 12;
  }
  return score;
}

async function callMcpSearch(args, attempt = 1) {
  try {
    const res = await fetch(MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Math.floor(Math.random() * 1e6),
        method: "tools/call",
        params: { name: "search_jobs", arguments: args },
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data?.result?.structuredContent?.jobs || [];
  } catch (err) {
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 1200 * attempt));
      return callMcpSearch(args, attempt + 1);
    }
    console.warn(`MCP query failed (${JSON.stringify(args)}): ${err.message}`);
    return [];
  }
}

async function resolveCanonicalUrl(jobId, attempt = 1) {
  const shortUrl = `https://tivrin.com/c/ai/${jobId}`;
  try {
    const res = await fetch(shortUrl, {
      method: "HEAD",
      redirect: "manual",
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(15000),
    });
    let loc = res.headers.get("location") || "";
    if (!loc && res.status === 405) {
      const resGet = await fetch(shortUrl, {
        method: "GET",
        redirect: "manual",
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(15000),
      });
      loc = resGet.headers.get("location") || "";
    }
    if (!loc) return null;
    const clean = loc.split("?")[0].trim();
    if (!clean.startsWith("https://tivrin.com/jobs/")) return null;
    return clean;
  } catch (err) {
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 1000 * attempt));
      return resolveCanonicalUrl(jobId, attempt + 1);
    }
    return null;
  }
}

async function mapConcurrent(items, limit, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur], cur);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

function buildReadme(sections, updatedIso) {
  const totalJobs = sections.reduce((sum, s) => sum + s.jobs.length, 0);
  const distinctEmployers = new Set(
    sections.flatMap((s) => s.jobs.map((j) => normalizeKey(j.employer)))
  ).size;
  const updatedHuman = new Date(updatedIso).toUTCString().replace("GMT", "UTC");

  const summaryRows = sections
    .map(
      (s) =>
        `| [${s.title}](#${s.anchor}) | **${s.jobs.length}** | ${s.blurb.split(".")[0]}. |`
    )
    .join("\n");

  const sectionBlocks = sections
    .map((s) => {
      const rows = s.jobs
        .map((j) => {
          return `| **${escapeMd(j.employer)}** | ${escapeMd(j.title)} | ${escapeMd(j.location)} | ${escapeMd(j.details)} | ${escapeMd(j.posted_short)} | [Apply →](${j.url}) |`;
        })
        .join("\n");

      return `## ${s.title}

> ${s.blurb}

| Company | Role | Location | Pay / Mode | Posted | Apply |
| :--- | :--- | :--- | :--- | :---: | :---: |
${rows}

<p align="right"><a href="#global-remote--uaegcc-jobs-2026">↑ Back to top</a></p>`;
    })
    .join("\n\n---\n\n");

  return `<div align="center">

<a href="https://tivrin.com/go/github">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/tivrin/.github/main/profile/assets/tivrin-logo-white-2400.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/tivrin/.github/main/profile/assets/tivrin-logo-2400.png" />
    <img alt="Tivrin: AI Job Search & Hiring" src="https://raw.githubusercontent.com/tivrin/.github/main/profile/assets/tivrin-logo-on-ink-2400.png" width="220" />
  </picture>
</a>

# Global Remote & UAE/GCC Jobs (2026)

**Apply to any job in 1 click. Never fill out a career portal again.**

Daily auto-updated board of **${totalJobs} live, verified Remote Worldwide, UAE/GCC, and international roles** across **${distinctEmployers} employers**, synced directly from official company career portals via [**Tivrin**](https://tivrin.com/go/github) (**500,000+ verified direct-employer roles across 34,000+ employers in 28 global markets**).

<p>
  <a href="https://chromewebstore.google.com/detail/ai-job-copilot-by-tivrin/lgbahmiopiikenffpkiddgokmfojeljo"><img src="https://img.shields.io/badge/Chrome_Extension-1--Click_Apply-111111?style=for-the-badge&logo=googlechrome&logoColor=FACC15" alt="Install Tivrin Chrome Extension" /></a>
  <a href="https://tivrin.com/remote"><img src="https://img.shields.io/badge/Remote_Worldwide-tivrin.com-111111?style=for-the-badge&logo=safari&logoColor=FACC15" alt="Remote Jobs on Tivrin" /></a>
  <a href="https://tivrin.com/ae/jobs"><img src="https://img.shields.io/badge/UAE_%26_GCC-tivrin.com-111111?style=for-the-badge&logo=globe&logoColor=FACC15" alt="UAE and GCC Jobs" /></a>
  <a href="https://t.me/tivrinjobs"><img src="https://img.shields.io/badge/Telegram_Alerts-@tivrinjobs-111111?style=for-the-badge&logo=telegram&logoColor=38BDF8" alt="Telegram Job Alerts" /></a>
  <a href="https://apps.apple.com/in/app/id6831881624"><img src="https://img.shields.io/badge/iOS-App_Store-111111?style=for-the-badge&logo=apple&logoColor=white" alt="Tivrin iOS App" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Verified_Openings-${totalJobs}-16a34a?style=flat-square" alt="Verified Openings" />
  <img src="https://img.shields.io/badge/Updates-Daily_at_04:30_UTC-2563eb?style=flat-square" alt="Daily Auto Update" />
  <img src="https://img.shields.io/badge/Source-Tivrin_Live_MCP-111111?style=flat-square" alt="Tivrin Live MCP" />
</p>

</div>

> **Apply 10x faster across global portals:** Install the [**AI Job Copilot by Tivrin Chrome Extension**](https://chromewebstore.google.com/detail/ai-job-copilot-by-tivrin/lgbahmiopiikenffpkiddgokmfojeljo) to autofill Workday, Greenhouse, Lever, Ashby, Google Forms, and employer career portals in **1 click**. Star this repo to track fresh remote & international roles daily!

**Query live roles & stated salaries directly inside Claude, ChatGPT, or Cursor (MCP):**

\`\`\`bash
claude mcp add --transport http tivrin-public https://tivrin.com/mcp/public
\`\`\`

---

## Live Board Overview

- **Last synced:** \`${updatedHuman}\`
- **Live verified roles in this README:** **${totalJobs}** across **${distinctEmployers}** employers
- **Explore regional hubs:** [Remote Worldwide](https://tivrin.com/remote) · [UAE](https://tivrin.com/ae/jobs) · [Saudi Arabia](https://tivrin.com/sa/jobs) · [Qatar](https://tivrin.com/qa/jobs) · [Global Overseas Hub](https://tivrin.com/overseas) · [India Fresher & Off-Campus Board](https://github.com/Tivrin/india-fresher-off-campus-jobs-2026)

| Region / Track | Open Roles | Focus |
| :--- | :---: | :--- |
${summaryRows}

---

## Global Job Seeker Toolkit

- [**1-Click Autofill Chrome Extension**](https://chromewebstore.google.com/detail/ai-job-copilot-by-tivrin/lgbahmiopiikenffpkiddgokmfojeljo) — Fill Workday, Greenhouse, Lever, Ashby, and employer career portals in one click.
- [**Offer Battle (Global Offer Compare)**](https://tivrin.com/tools/offer-compare) — Compare job offers side-by-side across USD, GBP, EUR, AED, SGD, and INR (base, equity, bonus & 4-year total comp).
- [**Relocation Parity (36 Global Hubs)**](https://tivrin.com/tools/relocation-compare) — Benchmark real purchasing power, taxes, 1BR rent, and monthly savings across London, Dubai, New York, Berlin, Singapore & Bengaluru.
- [**ATS Resume Score & Tailor**](https://tivrin.com/tools/resume-score) — Match your resume against any job description and surface missing requirements.
- [**Job Authenticity Checker**](https://tivrin.com/check) — Verify international job links, visa claims, and offer letters against official employer sites.
- [**2026 Hiring Pulse Report**](https://tivrin.com/reports/hiring-pulse-2026) · [**Download Mobile & Desktop Apps**](https://tivrin.com/download) · [**1-Click Browser Extension**](https://tivrin.com/extension)
- [**Global Visa Sponsor & Eligibility Checker**](https://tivrin.com/tools/visa-checker) — Look up US H-1B, UK Skilled Worker, and Singapore EP sponsors + 5-country eligibility.
- [**ATS Resume vs JD Match**](https://tivrin.com/tools/jd-match) — Grade resume-to-JD alignment and extract missing must-have skills.
- [**100%-Remote Global Jobs Feed (10,700+ Roles)**](https://tivrin.com/feeds/generic-remote.xml) — Dedicated zero-auth XML feed of verified 100%-remote roles across 28 global markets.
- **MCP Server (\`tivrin-mcp-server 1.3.1\`, 9 Tools):** Connect \`https://tivrin.com/mcp/public\` or run \`npx -y github:Tivrin/tivrin-mcp-server\` ([Connector Guide](https://tivrin.com/connector)).
- [**Query Live Jobs in Claude, ChatGPT or Cursor (Zero-Auth MCP)**](https://tivrin.com/mcp/public) — Connect \`https://tivrin.com/mcp/public\` ([MCP setup & CLI](https://github.com/Tivrin/tivrin-mcp-server) · [Connector Guide](https://tivrin.com/connector)) with zero sign-in.

---

${sectionBlocks}

---

## How This Repository Stays Fresh

This repository refreshes automatically every day at **04:30 UTC** via GitHub Actions ([daily-update.yml](.github/workflows/daily-update.yml)) running [\`scripts/update_jobs.mjs\`](scripts/update_jobs.mjs):

1. Queries live verified Remote Worldwide, UAE, Saudi Arabia, Qatar, US, UK, Germany, Singapore, Canada, and Australia openings from [Tivrin's public MCP endpoint](https://tivrin.com/mcp/public).
2. Deduplicates cross-posted roles, filters out low-signal listings, and balances employer diversity across regions.
3. Resolves and verifies every job's canonical \`https://tivrin.com/jobs/<slug>\` listing page.
4. Writes both this \`README.md\` and machine-readable [\`data/jobs.json\`](data/jobs.json).

Want instant Telegram alerts? Join [**@tivrinjobs**](https://t.me/tivrinjobs) or message [**@TivrinJobsBot**](https://t.me/TivrinJobsBot).

## Contributing & Community

Spot a great remote company or want to refine filtering? See [CONTRIBUTING.md](CONTRIBUTING.md) or open an issue/PR.

<div align="center">

Built by [**Tivrin**](https://tivrin.com) · [Chrome Extension](https://chromewebstore.google.com/detail/ai-job-copilot-by-tivrin/lgbahmiopiikenffpkiddgokmfojeljo) · [iOS](https://apps.apple.com/in/app/id6831881624) · [Android](https://play.google.com/store/apps/details?id=com.highlisted.app) · [MCP Server](https://github.com/Tivrin/tivrin-mcp-server) · [LinkedIn](https://www.linkedin.com/company/tivrin) · [YouTube](https://www.youtube.com/@tivrin)

</div>
`;
}

async function main() {
  console.log("Fetching live Global Remote & UAE/GCC openings from Tivrin MCP...");
  const globalSeenIds = new Set();
  const globalSeenPairs = new Set();
  const globalEmployerCounts = new Map();
  const selectedByCategory = [];

  for (const cat of CATEGORIES) {
    const rawPool = [];
    for (const q of cat.queries) {
      const jobs = await callMcpSearch(q);
      for (const j of jobs) {
        rawPool.push({ ...j, country: j.country || q.country || null });
      }
    }

    const deduped = [];
    const localSeenIds = new Set();
    for (const job of rawPool) {
      if (!job || !job.job_id || localSeenIds.has(job.job_id) || globalSeenIds.has(job.job_id)) {
        continue;
      }
      if (!isAcceptableJob(job)) continue;
      localSeenIds.add(job.job_id);
      deduped.push(job);
    }

    deduped.sort((a, b) => scoreJob(b) - scoreJob(a));

    const picked = [];
    const localEmployerCounts = new Map();
    const desiredBuffer = Math.ceil(cat.target * 1.15);

    for (const job of deduped) {
      if (picked.length >= desiredBuffer) break;
      const employer = cleanEmployer(job.employer);
      const title = cleanTitle(job.title);
      const empKey = normalizeKey(employer);
      const pairKey = `${empKey}::${normalizeKey(title)}`;

      if (globalSeenPairs.has(pairKey)) continue;
      if ((localEmployerCounts.get(empKey) || 0) >= cat.maxPerEmployer) continue;
      if ((globalEmployerCounts.get(empKey) || 0) >= 4) continue;

      globalSeenIds.add(job.job_id);
      globalSeenPairs.add(pairKey);
      localEmployerCounts.set(empKey, (localEmployerCounts.get(empKey) || 0) + 1);
      globalEmployerCounts.set(empKey, (globalEmployerCounts.get(empKey) || 0) + 1);

      picked.push({
        job_id: job.job_id,
        employer,
        title,
        country: job.country || null,
        location: cleanLocation(job.location, job.country, job.work_mode),
        work_mode: job.work_mode || null,
        remote_scope: job.remote_scope || null,
        visa_sponsored: Boolean(job.visa_sponsored),
        pay: sanitizePay(job),
        details: formatTags(job),
        posted_on: job.posted_on || null,
        posted_short: formatDate(job.posted_on),
      });
    }

    console.log(`Category "${cat.title}": pool=${rawPool.length}, candidates=${picked.length}`);
    selectedByCategory.push({ cat, picked });
  }

  const allPicked = selectedByCategory.flatMap((x) => x.picked);
  console.log(`Resolving canonical https://tivrin.com/jobs/<slug> URLs for ${allPicked.length} jobs (concurrency=${RESOLVE_CONCURRENCY})...`);

  const resolvedUrls = await mapConcurrent(allPicked, RESOLVE_CONCURRENCY, async (job) => {
    return resolveCanonicalUrl(job.job_id);
  });

  const urlMap = new Map();
  allPicked.forEach((job, i) => {
    if (resolvedUrls[i]) urlMap.set(job.job_id, resolvedUrls[i]);
  });

  const finalSections = selectedByCategory.map(({ cat, picked }) => {
    const valid = picked
      .filter((j) => urlMap.has(j.job_id))
      .slice(0, cat.target)
      .map((j) => ({ ...j, url: urlMap.get(j.job_id) }));
    return {
      id: cat.id,
      title: cat.title,
      anchor: cat.anchor,
      blurb: cat.blurb,
      jobs: valid,
    };
  });

  const totalFinal = finalSections.reduce((sum, s) => sum + s.jobs.length, 0);
  console.log(`Resolved ${totalFinal} live verified global jobs with canonical URLs.`);

  if (totalFinal < MIN_TOTAL_JOBS) {
    throw new Error(`Expected at least ${MIN_TOTAL_JOBS} verified jobs, got ${totalFinal}`);
  }

  const updatedIso = new Date().toISOString();
  const readme = buildReadme(finalSections, updatedIso);

  await fs.mkdir(path.join(ROOT, "data"), { recursive: true });
  await fs.writeFile(path.join(ROOT, "README.md"), readme, "utf8");
  await fs.writeFile(
    path.join(ROOT, "data", "jobs.json"),
    JSON.stringify(
      {
        updated_at: updatedIso,
        source: "https://tivrin.com/mcp/public",
        total_jobs: totalFinal,
        categories: finalSections.map((s) => ({
          id: s.id,
          title: s.title,
          count: s.jobs.length,
          jobs: s.jobs,
        })),
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  for (const s of finalSections) {
    console.log(`  - ${s.title}: ${s.jobs.length}`);
  }
  console.log("Successfully updated README.md and data/jobs.json.");
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error("Update failed:", err);
    process.exit(1);
  });
}

export { cleanLocation, formatTags, sanitizePay, isAcceptableJob };

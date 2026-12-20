'use strict';

const {
  normalizeWhitespace,
  splitIntoSentences,
  splitIntoClauses,
  uniqueStrings,
  makeId
} = require('../utils/textUtils');
const { verifyQuoteAgainstSources, detectNegation, detectUncertainty } = require('./quoteVerifier');
const { detectContradictions, assessReadiness } = require('./readinessChecker');

/**
 * Vague terms dictionary required by specification.
 */
const VAGUE_TERMS = [
  { term: 'modern', question: 'What does "modern" mean visually for you? Can you share 2–3 reference websites or brands?' },
  { term: 'simple', question: 'Which specific features should remain minimal or excluded to keep it "simple"?' },
  { term: 'quickly', question: 'What is the exact target launch date instead of "quickly"?' },
  { term: 'asap', question: 'What is the hard calendar deadline and preferred milestone schedule instead of "ASAP"?' },
  { term: 'attractive', question: 'What visual style, color palette, or mood feels "attractive" for your target audience?' },
  { term: 'professional', question: 'Can you share examples of "professional" designs or tone of voice you prefer?' },
  { term: 'user-friendly', question: 'Who are your primary users and which key user journeys must feel effortless?' },
  { term: 'advanced', question: 'Which specific "advanced" capabilities or integrations are actually required in scope?' },
  { term: 'easy', question: 'What specific tasks should be "easy" (e.g., content editing, checkout, onboarding)?' },
  { term: 'fast', question: 'Do you have a specific page-load or performance target (e.g., under 2 seconds)?' }
];

/**
 * Extraction rules covering all 10 required requirement topics.
 */
const PROJECT_TYPE_RULES = [
  { label: 'E-commerce website', regex: /\b(e-?commerce|online\s+store|shopping\s+(?:site|website|cart)|marketplace)\b/i },
  { label: 'Portfolio website', regex: /\bportfolio\s+(?:website|site|page)?\b/i },
  { label: 'Business / company website', regex: /\b(?:business|company|corporate|agency)\s+(?:website|site)\b/i },
  { label: 'Landing page', regex: /\blanding\s+page\b/i },
  { label: 'Web application', regex: /\bweb\s+(?:app|application|portal|platform)\b/i },
  { label: 'SaaS platform', regex: /\bsaas\s*(?:app|application|platform|product|website)?\b/i },
  { label: 'Mobile app', regex: /\bmobile\s+app(?:lication)?\b/i },
  { label: 'Dashboard / admin portal', regex: /\b(?:dashboard|admin\s+portal|management\s+system)\b/i },
  { label: 'Blog website', regex: /\bblog\s*(?:website|site|platform)?\b/i },
  { label: 'Website', regex: /\b(?:website|web\s*site|site)\b/i }
];

const FEATURE_RULES = [
  { label: 'Login and registration system', term: 'login', regex: /\b(?:login|log\s+in|sign\s+in|registration|sign\s+up|signup|user\s+auth(?:entication)?|account\s+creation)\b/i },
  { label: 'Payment integration', term: 'payment', regex: /\b(?:payment\s*(?:integration|gateway|processing|system)?|stripe|razorpay|paypal|checkout|online\s+payments?)\b/i },
  { label: 'Contact form', term: 'contact form', regex: /\bcontact\s+form\b/i },
  { label: 'Admin panel', term: 'admin', regex: /\b(?:admin\s+(?:panel|dashboard|portal)|backend\s+panel)\b/i },
  { label: 'Search functionality', term: 'search', regex: /\bsearch\s*(?:bar|feature|functionality|filter)?\b/i },
  { label: 'User dashboard', term: 'dashboard', regex: /\b(?:user\s+)?dashboard\b/i },
  { label: 'Analytics and reporting', term: 'analytics', regex: /\b(?:analytics|reporting|reports|tracking)\b/i },
  { label: 'Email / push notifications', term: 'notifications', regex: /\b(?:notifications?|email\s+alerts?|sms\s+alerts?)\b/i },
  { label: 'Blog / CMS', term: 'blog', regex: /\b(?:blog|cms|content\s+management)\b/i },
  { label: 'Booking / appointment system', term: 'booking', regex: /\b(?:booking|appointments?|scheduling|calendar\s+sync)\b/i },
  { label: 'Chatbot / AI assistant', term: 'chatbot', regex: /\b(?:chatbot|ai\s+assistant|live\s+chat)\b/i },
  { label: 'Social media integration', term: 'social media', regex: /\bsocial\s+media\s*(?:integration|links|feed|sharing)?\b/i },
  { label: 'Multi-language support', term: 'language', regex: /\b(?:multi-?language|multilingual|localization|translation)\b/i },
  { label: 'Dark mode', term: 'dark mode', regex: /\bdark\s+mode\b/i },
  { label: 'SEO optimization', term: 'seo', regex: /\b(?:seo|search\s+engine\s+optimization)\b/i },
  { label: 'Role-based access control', term: 'roles', regex: /\b(?:role-?based|user\s+roles|permissions?|rbac)\b/i },
  { label: 'File upload', term: 'upload', regex: /\b(?:file\s+upload|image\s+upload|document\s+upload)\b/i },
  { label: 'Newsletter signup', term: 'newsletter', regex: /\bnewsletter\b/i }
];

const PAGE_REGEX = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|single|multiple|several)\s*(?:-|\s)?\s*pages?\b|\b(home|about(?:\s+us)?|contact(?:\s+us)?|services|pricing|faq|products?|gallery|portfolio|checkout|cart|profile|settings)\s+page\b/gi;

const DELIVERABLE_RULES = [
  { label: 'Responsive design', regex: /\bresponsive\s*(?:design|layout|website|ui)?\b/i },
  { label: 'UI/UX design / Figma mockups', regex: /\b(?:figma|wireframes?|mockups?|prototypes?|ui\/?ux\s+design)\b/i },
  { label: 'Source code repository', regex: /\b(?:source\s+code|github\s+repo(?:sitory)?|codebase)\b/i },
  { label: 'Deployment / hosting setup', regex: /\b(?:deploy(?:ment)?|hosting\s+setup|launch\s+on|publish\s+to|production\s+deployment)\b/i },
  { label: 'Documentation / handover guide', regex: /\b(?:documentation|user\s+guide|handover|training\s+manual)\b/i },
  { label: 'Logo / brand assets', regex: /\b(?:logo\s+design|branding|brand\s+assets?)\b/i },
  { label: 'Database setup', regex: /\b(?:database\s+(?:setup|design|schema)|mongodb|postgres(?:ql)?|mysql)\b/i },
  { label: 'API / backend integration', regex: /\b(?:rest\s+api|api\s+integration|backend\s+api)\b/i }
];

const CONSTRAINT_REGEX = /\b(mobile[\s-]friendly|responsive|must\s+(?:use|support|work|run|be)|built\s+(?:with|in|using)|only\s+using|no\s+external|browser\s+support|wcag|accessible|accessibility|gdpr|hipaa|ssl|https|security|wordpress|react|node\.?js|next\.?js|html|css|budget\s+cap|limited\s+to|within\s+budget)\b/i;

const EXACT_DATE_REGEX = /\b((?:by|before|on|due|deadline(?:\s+is)?)\s+(?:\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?|\d{4}-\d{2}-\d{2}|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s+\d{4})?)|in\s+\d+\s+(?:days?|weeks?|months?)|within\s+\d+\s+(?:days?|weeks?|months?)|\d+\s+(?:days?|weeks?|months?)\s+(?:deadline|timeline|delivery))\b/i;

const VAGUE_DATE_REGEX = /\b(quickly|asap|urgent(?:ly)?|soon|immediately|as\s+soon\s+as\s+possible|fast\s+delivery|rush|next\s+week|this\s+week|end\s+of\s+month|flexible|no\s+rush|no\s+deadline)\b/i;

const BUDGET_EXACT_REGEX = /(?:budget\s*(?:is|of|:)?\s*)?(?:rs\.?|inr|₹|\$|usd|eur|€)\s*[\d,]+(?:\.\d{1,2})?(?:\s*(?:k|lakh|lakhs|thousand|million))?\b/i;
const BUDGET_VAGUE_REGEX = /\b(low\s+budget|tight\s+budget|limited\s+budget|cheap|affordable|reasonable\s+price|budget\s+tbd|depends\s+on\s+quote|not\s+decided\s+budget)\b/i;

const RESPONSIBILITY_REGEX = /\b((?:we|client|you|developer|team|designer)\s+will\s+(?:send|provide|supply|handle|manage|buy|purchase|host|write|create|share|maintain)|client\s+(?:provides|handles|owns)|hosting\s+(?:by|from)\s+(?:us|client|you)|domain\s+(?:by|from)\s+(?:us|client|you))\b/i;

const CONTENT_REGEX = /\b(photos?|images?|videos?|copy(?:writing)?|text\s+content|content|logo|assets?|product\s+list|catalog|branding\s+material)\b/i;

const COMPLETION_REGEX = /\b(done\s+when|completed\s+when|completion\s+criteria|acceptance\s+criteria|ready\s+when|sign[\s-]?off|delivered\s+and\s+tested|deployed\s+(?:live|to\s+production)|passes?\s+(?:all\s+)?tests?)\b/i;

/**
 * Determine priority level for a topic per specification:
 * - High Priority: Scope (Project Type, Pages & Screens), Essential Features, Deadline
 * - Medium Priority: Budget, Responsibilities, Constraints, Deliverables, Content
 * - Low Priority: Design preferences and optional improvements
 */
function getTopicPriority(topic) {
  switch (topic) {
    case 'Project Type':
    case 'Pages & Screens':
    case 'Features':
    case 'Dates & Deadlines':
      return 'High';
    case 'Budget':
    case 'Responsibilities':
    case 'Constraints':
    case 'Deliverables':
    case 'Content Requirements':
    case 'Completion Criteria':
      return 'Medium';
    default:
      return 'Low';
  }
}

/**
 * Default missing-item definitions & clarification questions for core topics.
 */
const MISSING_TOPIC_TEMPLATES = [
  {
    topic: 'Project Type',
    extractedInfo: 'Project type or primary deliverable format is not specified.',
    reason: 'The request does not clearly state what type of product should be built.',
    suggestedQuestion: 'What exact type of product do you need (e.g., business website, e-commerce store, web app, mobile app)?',
    priority: 'High'
  },
  {
    topic: 'Pages & Screens',
    extractedInfo: 'Required pages or screens are not listed.',
    reason: 'No specific page count or sitemap was provided.',
    suggestedQuestion: 'Which exact pages or screens are required (e.g., Home, About, Services, Contact)?',
    priority: 'High'
  },
  {
    topic: 'Features',
    extractedInfo: 'Required functional features are not specified.',
    reason: 'No concrete interactive features or integrations were mentioned.',
    suggestedQuestion: 'Which essential features must be included in version 1 (e.g., contact form, login, payments, admin panel)?',
    priority: 'High'
  },
  {
    topic: 'Dates & Deadlines',
    extractedInfo: 'Exact deadline or delivery schedule is missing.',
    reason: 'No firm target date or milestone timeline was provided.',
    suggestedQuestion: 'What is your exact target launch date or delivery deadline?',
    priority: 'High'
  },
  {
    topic: 'Budget',
    extractedInfo: 'Project budget has not been provided.',
    reason: 'No budget range or currency figure appears in the request.',
    suggestedQuestion: 'What is your approved budget or budget range for this project?',
    priority: 'Medium'
  },
  {
    topic: 'Responsibilities',
    extractedInfo: 'Client vs. developer responsibilities are unclear.',
    reason: 'It is not specified who handles hosting, domain, content entry, and maintenance.',
    suggestedQuestion: 'Who will be responsible for domain, hosting, content uploads, and post-launch maintenance?',
    priority: 'Medium'
  },
  {
    topic: 'Content Requirements',
    extractedInfo: 'Content and media assets plan is missing.',
    reason: 'The request does not specify who will supply copy, photos, logo, or videos.',
    suggestedQuestion: 'Will you provide all text, images, logos, and videos, or should we create/source them?',
    priority: 'Medium'
  },
  {
    topic: 'Completion Criteria',
    extractedInfo: 'Definition of completion / acceptance criteria is missing.',
    reason: 'There is no explicit agreement on how completion and sign-off will be measured.',
    suggestedQuestion: 'What defines "project complete" and ready for final sign-off (e.g., deployed live, tested on mobile, client approval)?',
    priority: 'Medium'
  },
  {
    topic: 'Constraints',
    extractedInfo: 'Technical, platform, or compliance constraints are not specified.',
    reason: 'No required tech stack, browser targets, or regulatory constraints were mentioned.',
    suggestedQuestion: 'Are there any mandatory technologies, devices, accessibility, or security constraints?',
    priority: 'Low'
  }
];

/**
 * Analyze a client request together with optional Client Answers (separate sources).
 *
 * Never mutates or overwrites originalRequest.
 * Every Confirmed requirement is verified verbatim via quoteVerifier.
 */
function analyzeRequest(originalRequest, options = {}) {
  const {
    clientAnswers = [],
    existingQuestions = [],
    existingBrief = null
  } = options;

  const cleanedOriginal = normalizeWhitespace(originalRequest);
  if (!cleanedOriginal) {
    throw new Error('Original client request cannot be empty.');
  }

  // Build ordered source documents (Original Request + verified Client Answers)
  const sources = [
    {
      text: originalRequest.trim(),
      sourceType: 'Original Request',
      answerId: null
    }
  ];

  for (const ans of clientAnswers) {
    if (ans && typeof ans.answerText === 'string' && ans.answerText.trim()) {
      sources.push({
        text: ans.answerText.trim(),
        sourceType: 'Client Answer',
        answerId: String(ans.id || ans._id || '')
      });
    }
  }

  const confirmedRequirements = [];
  const unclearRequirements = [];
  const missingRequirements = [];
  const excludedRequirements = [];
  const vagueTerms = [];
  const seenItems = new Set();
  const coveredTopics = new Set();

  const registerItem = (item) => {
    const key = `${item.topic}|${item.extractedInfo}|${item.sourceType}|${item.classification}`.toLowerCase();
    if (seenItems.has(key)) return;
    seenItems.add(key);

    if (item.classification === 'Confirmed') {
      confirmedRequirements.push(item);
      coveredTopics.add(item.topic);
    } else if (item.classification === 'Excluded') {
      excludedRequirements.push(item);
      coveredTopics.add(item.topic);
    } else if (item.classification === 'Unclear') {
      unclearRequirements.push(item);
      coveredTopics.add(item.topic);
    } else {
      missingRequirements.push(item);
    }
  };

  // Helper to run Quote Lock before adding any extracted item
  const pushWithQuoteLock = ({
    topic,
    extractedInfo,
    proposedClassification,
    quote,
    targetTerm,
    source,
    reason,
    suggestedQuestion = '',
    tags = []
  }) => {
    const lock = verifyQuoteAgainstSources(quote, [source], {
      targetTerm,
      proposedClassification
    });

    const finalClassification = lock.verified
      ? lock.safeClassification
      : proposedClassification === 'Confirmed'
        ? 'Unclear'
        : proposedClassification;

    const finalReason =
      finalClassification === 'Excluded' && lock.negation.isNegated
        ? `Excluded based on negation/exclusion wording ("${lock.negation.matchedPattern}").`
        : finalClassification === 'Unclear' && lock.uncertainty.isUncertain
          ? `Unclear due to tentative wording ("${lock.uncertainty.matchedPattern}").`
          : reason;

    registerItem({
      id: makeId('req'),
      topic,
      extractedInfo,
      classification: finalClassification,
      sourceQuote: lock.exactQuote,
      sourceType: lock.sourceType || source.sourceType,
      sourceAnswerId: lock.sourceAnswerId || source.answerId,
      quoteVerified: lock.verified,
      verificationNote: lock.verificationNote,
      reason: finalReason,
      suggestedQuestion: finalClassification === 'Unclear' ? suggestedQuestion : '',
      manualOverride: false,
      priority: getTopicPriority(topic),
      tags
    });
  };

  // Analyze each source document independently (Original Request + each Client Answer)
  for (const source of sources) {
    const sentences = splitIntoSentences(source.text);

    for (const sentence of sentences) {
      const clauses = splitIntoClauses(sentence);

      for (const clause of clauses) {
        // 1. Detect vague terms in context
        for (const vague of VAGUE_TERMS) {
          const regex = new RegExp(`\\b${vague.term.replace('-', '[-\\s]?')}\\b`, 'i');
          if (regex.test(clause)) {
            const existing = vagueTerms.find(
              (v) => v.term.toLowerCase() === vague.term.toLowerCase() && v.sourceQuote === clause
            );
            if (!existing) {
              vagueTerms.push({
                term: vague.term,
                sourceQuote: clause,
                sourceType: source.sourceType,
                reason: `Subjective/vague term "${vague.term}" needs concrete definition.`
              });
            }
          }
        }

        // 2. Project Type
        for (const rule of PROJECT_TYPE_RULES) {
          const m = clause.match(rule.regex);
          if (m) {
            const neg = detectNegation(clause, m[0]);
            const unc = detectUncertainty(clause, m[0]);
            pushWithQuoteLock({
              topic: 'Project Type',
              extractedInfo: rule.label,
              proposedClassification: neg.isNegated ? 'Excluded' : unc.isUncertain ? 'Unclear' : 'Confirmed',
              quote: clause,
              targetTerm: m[0],
              source,
              reason: `Explicitly identifies the project type as "${rule.label}".`,
              suggestedQuestion: 'Can you confirm the exact type of product to be built?'
            });
            break; // Match most specific type per clause
          }
        }

        // 3. Pages & Screens
        PAGE_REGEX.lastIndex = 0;
        const pageMatches = [];
        let pm;
        while ((pm = PAGE_REGEX.exec(clause)) !== null) {
          pageMatches.push(pm[0].trim());
        }
        if (pageMatches.length > 0) {
          const uniquePages = uniqueStrings(pageMatches);
          const summary = uniquePages.join(', ');
          const neg = detectNegation(clause, uniquePages[0]);
          const unc = detectUncertainty(clause, uniquePages[0]);
          pushWithQuoteLock({
            topic: 'Pages & Screens',
            extractedInfo: summary,
            proposedClassification: neg.isNegated ? 'Excluded' : unc.isUncertain ? 'Unclear' : 'Confirmed',
            quote: clause,
            targetTerm: uniquePages[0],
            source,
            reason: `Mentions specific page/screen scope: ${summary}.`,
            suggestedQuestion: 'Please confirm the complete list of required pages/screens.'
          });
        }

        // 4. Features (context-aware with negation & uncertainty detection)
        for (const rule of FEATURE_RULES) {
          const m = clause.match(rule.regex);
          if (m) {
            const neg = detectNegation(clause, rule.term);
            const unc = detectUncertainty(clause, rule.term);
            pushWithQuoteLock({
              topic: 'Features',
              extractedInfo: rule.label,
              proposedClassification: neg.isNegated ? 'Excluded' : unc.isUncertain ? 'Unclear' : 'Confirmed',
              quote: clause,
              targetTerm: rule.term,
              source,
              reason: `Feature "${rule.label}" detected from explicit wording.`,
              suggestedQuestion: `Should "${rule.label}" be included in version 1, or deferred?`
            });
          }
        }

        // 5. Deliverables
        for (const rule of DELIVERABLE_RULES) {
          const m = clause.match(rule.regex);
          if (m) {
            const neg = detectNegation(clause, m[0]);
            const unc = detectUncertainty(clause, m[0]);
            pushWithQuoteLock({
              topic: 'Deliverables',
              extractedInfo: rule.label,
              proposedClassification: neg.isNegated ? 'Excluded' : unc.isUncertain ? 'Unclear' : 'Confirmed',
              quote: clause,
              targetTerm: m[0],
              source,
              reason: `Deliverable "${rule.label}" referenced in source text.`,
              suggestedQuestion: `Please confirm whether "${rule.label}" is expected in the final handover.`
            });
          }
        }

        // 6. Dates & Deadlines
        const exactDateMatch = clause.match(EXACT_DATE_REGEX);
        const vagueDateMatch = clause.match(VAGUE_DATE_REGEX);
        if (exactDateMatch) {
          const unc = detectUncertainty(clause, exactDateMatch[0]);
          pushWithQuoteLock({
            topic: 'Dates & Deadlines',
            extractedInfo: `Target timeline: ${exactDateMatch[0].trim()}`,
            proposedClassification: unc.isUncertain ? 'Unclear' : 'Confirmed',
            quote: clause,
            targetTerm: exactDateMatch[0],
            source,
            reason: 'Explicit timeframe or target date provided.',
            suggestedQuestion: 'Is this date a firm launch deadline or a soft target?'
          });
        } else if (vagueDateMatch) {
          pushWithQuoteLock({
            topic: 'Dates & Deadlines',
            extractedInfo: `Vague timeline: "${vagueDateMatch[0].trim()}"`,
            proposedClassification: 'Unclear',
            quote: clause,
            targetTerm: vagueDateMatch[0],
            source,
            reason: `Timing expression "${vagueDateMatch[0].trim()}" is ambiguous and lacks a firm date.`,
            suggestedQuestion: 'What is the exact calendar deadline instead of "' + vagueDateMatch[0].trim() + '"?'
          });
        }

        // 7. Budget
        const exactBudgetMatch = clause.match(BUDGET_EXACT_REGEX);
        const vagueBudgetMatch = clause.match(BUDGET_VAGUE_REGEX);
        if (exactBudgetMatch) {
          const unc = detectUncertainty(clause, exactBudgetMatch[0]);
          pushWithQuoteLock({
            topic: 'Budget',
            extractedInfo: `Budget: ${exactBudgetMatch[0].trim().replace(/^budget\s*(?:is|of|:)?\s*/i, '')}`,
            proposedClassification: unc.isUncertain ? 'Unclear' : 'Confirmed',
            quote: clause,
            targetTerm: exactBudgetMatch[0],
            source,
            reason: 'Explicit budget figure stated.',
            suggestedQuestion: 'Does this budget include domain, hosting, and third-party licenses?'
          });
        } else if (vagueBudgetMatch) {
          pushWithQuoteLock({
            topic: 'Budget',
            extractedInfo: `Unclear budget: "${vagueBudgetMatch[0].trim()}"`,
            proposedClassification: 'Unclear',
            quote: clause,
            targetTerm: vagueBudgetMatch[0],
            source,
            reason: 'Budget wording is vague with no approved numeric figure.',
            suggestedQuestion: 'What is the exact approved budget range?'
          });
        }

        // 8. Responsibilities
        const respMatch = clause.match(RESPONSIBILITY_REGEX);
        if (respMatch) {
          const unc = detectUncertainty(clause, respMatch[0]);
          // "We will send the photos" is explicitly stated as a client responsibility,
          // even though the photos themselves are not yet provided.
          const isFutureSendAsset = /\b(?:will\s+send|will\s+share|will\s+provide)\b/i.test(clause);
          pushWithQuoteLock({
            topic: 'Responsibilities',
            extractedInfo: respMatch[0].trim(),
            proposedClassification: isFutureSendAsset ? 'Unclear' : unc.isUncertain ? 'Unclear' : 'Confirmed',
            quote: clause,
            targetTerm: respMatch[0],
            source,
            reason: isFutureSendAsset
              ? 'Indicates client will provide items later, but no delivery date or quantity is confirmed.'
              : 'Explicitly assigns a project responsibility.',
            suggestedQuestion: 'By what exact date will those materials be delivered?'
          });
        }

        // 9. Content Requirements
        const contentMatch = clause.match(CONTENT_REGEX);
        if (contentMatch) {
          const isPending = /\b(?:will\s+send|will\s+share|will\s+provide|later|soon|pending|tbd)\b/i.test(clause);
          pushWithQuoteLock({
            topic: 'Content Requirements',
            extractedInfo: isPending
              ? `Pending content asset: ${contentMatch[0].trim()} (to be supplied later)`
              : `Content mentioned: ${contentMatch[0].trim()}`,
            proposedClassification: isPending ? 'Unclear' : 'Confirmed',
            quote: clause,
            targetTerm: contentMatch[0],
            source,
            reason: isPending
              ? 'Client mentioned supplying content later, without confirming final format, quantity, or date.'
              : 'Explicitly references required project content/assets.',
            suggestedQuestion: 'What exact content assets (quantity, format, and due date) will be provided?'
          });
        }

        // 10. Constraints
        const constraintMatch = clause.match(CONSTRAINT_REGEX);
        if (constraintMatch) {
          const neg = detectNegation(clause, constraintMatch[0]);
          const unc = detectUncertainty(clause, constraintMatch[0]);
          pushWithQuoteLock({
            topic: 'Constraints',
            extractedInfo: clause.length > 90 ? `${clause.slice(0, 87)}...` : clause,
            proposedClassification: neg.isNegated ? 'Excluded' : unc.isUncertain ? 'Unclear' : 'Confirmed',
            quote: clause,
            targetTerm: constraintMatch[0],
            source,
            reason: 'Explicit technical, platform, or design constraint mentioned.',
            suggestedQuestion: 'Are there any other mandatory technical or compliance constraints?'
          });
        }

        // 11. Completion Criteria
        const completionMatch = clause.match(COMPLETION_REGEX);
        if (completionMatch) {
          const unc = detectUncertainty(clause, completionMatch[0]);
          pushWithQuoteLock({
            topic: 'Completion Criteria',
            extractedInfo: clause.length > 90 ? `${clause.slice(0, 87)}...` : clause,
            proposedClassification: unc.isUncertain ? 'Unclear' : 'Confirmed',
            quote: clause,
            targetTerm: completionMatch[0],
            source,
            reason: 'Defines acceptance or completion criteria for the project.',
            suggestedQuestion: 'Who provides final written sign-off once these criteria are met?'
          });
        }
      }
    }
  }

  // Flag vague aesthetic terms as Unclear requirements (design preferences)
  for (const vague of vagueTerms) {
    const def = VAGUE_TERMS.find((v) => v.term.toLowerCase() === vague.term.toLowerCase());
    if (!def) continue;
    // Skip quickly/asap if already captured under Dates & Deadlines
    if (['quickly', 'asap', 'fast'].includes(vague.term.toLowerCase())) {
      const hasDateUnclear = unclearRequirements.some(
        (r) => r.topic === 'Dates & Deadlines' && r.sourceQuote === vague.sourceQuote
      );
      if (hasDateUnclear) continue;
    }

    registerItem({
      id: makeId('req'),
      topic: 'Design Preferences',
      extractedInfo: `Vague term: "${vague.term}"`,
      classification: 'Unclear',
      sourceQuote: vague.sourceQuote,
      sourceType: vague.sourceType,
      sourceAnswerId: null,
      quoteVerified: true,
      verificationNote: `Exact vague term "${vague.term}" verified in ${vague.sourceType}.`,
      reason: vague.reason,
      suggestedQuestion: def.question,
      manualOverride: false,
      priority: 'Low',
      tags: ['vague-term']
    });
  }

  // Add Missing items for core topics that were not covered by any source
  for (const tpl of MISSING_TOPIC_TEMPLATES) {
    if (!coveredTopics.has(tpl.topic)) {
      registerItem({
        id: makeId('req'),
        topic: tpl.topic,
        extractedInfo: tpl.extractedInfo,
        classification: 'Missing',
        sourceQuote: '',
        sourceType: 'Rule Engine',
        sourceAnswerId: null,
        quoteVerified: false,
        verificationNote: 'No matching statement found in original request or client answers.',
        reason: tpl.reason,
        suggestedQuestion: tpl.suggestedQuestion,
        manualOverride: false,
        priority: tpl.priority,
        tags: ['missing']
      });
    }
  }

  // Deduplicate/resolve Client Answer overrides:
  // If a Client Answer provides a Confirmed Budget/Deadline/Completion Criteria,
  // clear the older Missing item (we already avoided adding it above).
  // Also if a Client Answer explicitly confirms a topic that was previously Unclear
  // only because of a missing detail in Original Request, keep the record transparent.

  const allItems = [
    ...confirmedRequirements,
    ...unclearRequirements,
    ...missingRequirements,
    ...excludedRequirements
  ];

  // Signature Improvement 3: Contradiction Detection & Readiness Assessment
  const contradictions = detectContradictions(allItems);
  const readinessStatus = assessReadiness({
    confirmedRequirements,
    unclearRequirements,
    missingRequirements,
    excludedRequirements,
    contradictions
  });

  // Collect explicit confirmed deliverables list
  const deliverables = uniqueStrings(
    confirmedRequirements
      .filter((r) => r.topic === 'Deliverables' || r.topic === 'Project Type')
      .map((r) => r.extractedInfo)
  );

  // Build structured Brief (Confirmed only as agreed requirements; unresolved = "To be confirmed")
  const brief = buildStructuredBrief({
    confirmedRequirements,
    excludedRequirements,
    existingBrief,
    originalRequest: cleanedOriginal
  });

  // Generate prioritized Client Questions (preserving existing custom/edited questions & answers)
  const questions = buildClientQuestions({
    unclearRequirements,
    missingRequirements,
    contradictions,
    existingQuestions,
    clientAnswers
  });

  return {
    originalRequest: originalRequest.trim(),
    projectTitle: brief.projectTitle,
    projectOverview: brief.overview,
    confirmedRequirements,
    unclearRequirements,
    missingRequirements,
    excludedRequirements,
    deliverables,
    brief,
    questions,
    vagueTerms,
    contradictions,
    readinessStatus
  };
}

/**
 * Construct an editable Project Brief where ONLY Confirmed items appear as agreed
 * requirements and unresolved sections explicitly display "To be confirmed".
 * Preserves manually edited fields during recalculation (Client Answer Loop).
 */
function buildStructuredBrief({
  confirmedRequirements,
  excludedRequirements,
  existingBrief,
  originalRequest
}) {
  const byTopic = (topic) =>
    uniqueStrings(confirmedRequirements.filter((r) => r.topic === topic).map((r) => r.extractedInfo));

  const projectTypes = byTopic('Project Type');
  const pages = byTopic('Pages & Screens');
  const features = byTopic('Features');
  const deliverables = byTopic('Deliverables');
  const constraints = byTopic('Constraints');
  const dates = byTopic('Dates & Deadlines');
  const budgets = byTopic('Budget');
  const responsibilities = byTopic('Responsibilities');
  const completion = byTopic('Completion Criteria');
  const exclusions = uniqueStrings(excludedRequirements.map((r) => `${r.topic}: ${r.extractedInfo}`));

  const defaultTitle = projectTypes.length > 0
    ? `${projectTypes[0]} Brief`
    : 'Untitled Project Brief';

  const generatedOverview =
    projectTypes.length > 0
      ? `Agreed project type: ${projectTypes.join(', ')}. Only quote-verified confirmed details are listed below; unresolved items remain marked "To be confirmed".`
      : 'To be confirmed';

  const scopeParts = [];
  if (pages.length > 0) scopeParts.push(`Pages/Screens: ${pages.join(', ')}`);
  if (budgets.length > 0) scopeParts.push(`Approved Budget: ${budgets.join(', ')}`);
  if (exclusions.length > 0) scopeParts.push(`Explicitly Excluded: ${exclusions.join('; ')}`);

  const autoBrief = {
    projectTitle: defaultTitle,
    overview: generatedOverview,
    objectives: projectTypes.length > 0 ? `Deliver a verified ${projectTypes[0].toLowerCase()} meeting all confirmed requirements.` : 'To be confirmed',
    scope: scopeParts.length > 0 ? scopeParts.join('\n') : 'To be confirmed',
    deliverables: deliverables.length > 0 ? deliverables.map((d) => `- ${d}`).join('\n') : 'To be confirmed',
    features: features.length > 0 ? features.map((f) => `- ${f}`).join('\n') : 'To be confirmed',
    constraints: constraints.length > 0 ? constraints.map((c) => `- ${c}`).join('\n') : 'To be confirmed',
    timeline: dates.length > 0 ? dates.join('\n') : 'To be confirmed',
    responsibilities: responsibilities.length > 0 ? responsibilities.map((r) => `- ${r}`).join('\n') : 'To be confirmed',
    completionCriteria: completion.length > 0 ? completion.map((c) => `- ${c}`).join('\n') : 'To be confirmed',
    manuallyEditedFields: []
  };

  if (!existingBrief) {
    return autoBrief;
  }

  // Preserve any fields the user manually edited in the Brief Editor
  const manualFields = Array.isArray(existingBrief.manuallyEditedFields)
    ? existingBrief.manuallyEditedFields
    : [];

  const merged = { ...autoBrief, manuallyEditedFields: [...manualFields] };
  for (const field of manualFields) {
    if (existingBrief[field] !== undefined && existingBrief[field] !== null) {
      merged[field] = existingBrief[field];
    }
  }

  // Always preserve custom title if edited or previously saved with a non-default title
  if (existingBrief.projectTitle && existingBrief.projectTitle !== 'Untitled Project Brief' && manualFields.includes('projectTitle')) {
    merged.projectTitle = existingBrief.projectTitle;
  }

  return merged;
}

/**
 * Generate prioritized clarification questions and merge with any existing
 * custom/edited questions and Client Answers so the Client Answer Loop never loses state.
 */
function buildClientQuestions({
  unclearRequirements,
  missingRequirements,
  contradictions,
  existingQuestions = [],
  clientAnswers = []
}) {
  const answerByQuestionId = new Map();
  for (const ans of clientAnswers) {
    if (ans && ans.questionId) {
      answerByQuestionId.set(String(ans.questionId), ans);
    }
  }

  const questionMap = new Map();
  const questions = [];

  const addQuestion = (q) => {
    const key = q.question.toLowerCase().trim();
    if (questionMap.has(key)) return;
    questionMap.set(key, true);
    questions.push(q);
  };

  // Preserve existing questions first (keeps stable IDs for Client Answers!)
  for (const eq of existingQuestions) {
    const ans = answerByQuestionId.get(String(eq.id));
    addQuestion({
      id: eq.id || makeId('q'),
      topic: eq.topic || 'General',
      question: eq.question,
      priority: eq.priority || getTopicPriority(eq.topic),
      relatedRequirementId: eq.relatedRequirementId || null,
      isCustom: Boolean(eq.isCustom),
      answered: Boolean(ans || eq.answered),
      latestAnswerId: ans ? String(ans.id || ans._id || '') : eq.latestAnswerId || null,
      latestAnswerText: ans ? ans.answerText : eq.latestAnswerText || ''
    });
  }

  // Contradiction resolution questions (High priority)
  for (const c of contradictions) {
    addQuestion({
      id: makeId('q'),
      topic: c.topic,
      question: `Please resolve this contradiction in ${c.topic}: ${c.message}`,
      priority: 'High',
      relatedRequirementId: null,
      isCustom: false,
      answered: false,
      latestAnswerId: null,
      latestAnswerText: ''
    });
  }

  // Questions from Missing and Unclear items
  for (const item of [...missingRequirements, ...unclearRequirements]) {
    if (!item.suggestedQuestion) continue;
    // Skip re-adding if an existing question already covers the same topic and was answered
    const existingForTopic = existingQuestions.find(
      (eq) => eq.topic === item.topic && !eq.isCustom
    );
    if (existingForTopic && existingForTopic.question.toLowerCase() === item.suggestedQuestion.toLowerCase()) {
      continue;
    }

    addQuestion({
      id: makeId('q'),
      topic: item.topic,
      question: item.suggestedQuestion,
      priority: item.priority || getTopicPriority(item.topic),
      relatedRequirementId: item.id,
      isCustom: false,
      answered: false,
      latestAnswerId: null,
      latestAnswerText: ''
    });
  }

  // Sort High -> Medium -> Low
  const rank = { High: 0, Medium: 1, Low: 2 };
  questions.sort((a, b) => (rank[a.priority] ?? 3) - (rank[b.priority] ?? 3));

  return questions;
}

module.exports = {
  VAGUE_TERMS,
  analyzeRequest,
  buildStructuredBrief,
  buildClientQuestions
};

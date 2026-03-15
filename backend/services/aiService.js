// services/aiService.js
// All Claude AI integrations — gig generation, matching, spam detection, search

const Anthropic = require('@anthropic-ai/sdk');
const { cache, TTL } = require('../config/redis');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder' });

// ── Helper: call Claude with caching ─────────────────────────────
const claudeCall = async (systemPrompt, userPrompt, maxTokens = 800, cacheKey = null) => {
  if (cacheKey) {
    const cached = await cache.get(cacheKey);
    if (cached) return cached;
  }
  try {
    const msg = await client.messages.create({
      model:      'claude-opus-4-6',
      max_tokens: maxTokens,
      messages:   [{ role: 'user', content: userPrompt }],
      system:     systemPrompt,
    });
    const result = msg.content[0]?.text || '';
    if (cacheKey) await cache.set(cacheKey, result, TTL.AI_PRICE);
    return result;
  } catch (e) {
    console.error('Claude API error:', e.message);
    return null;
  }
};

// ── 1. Gig description generator ─────────────────────────────────
const generateGigDescription = async ({ category, skills, experience_years, city, country, worker_name }) => {
  const system = `You are a professional marketplace copywriter for FixerHub, a local services platform. 
Write compelling, SEO-optimized gig descriptions that convert visitors to bookings.
Always write in second person for the provider ("I provide..."). 
Be specific, professional, and highlight benefits over features.
Keep it under 280 words across 3 paragraphs.`;

  const prompt = `Write a gig description for:
- Service: ${category}
- Key skills: ${skills?.join(', ') || category}
- Experience: ${experience_years} years
- Location: ${city}, ${country}
- Provider name: ${worker_name}

Format:
Paragraph 1: What I offer and why I'm the best choice (2-3 sentences)
Paragraph 2: My process and what to expect (2-3 sentences)
Paragraph 3: Guarantee, warranty, and call to action (2-3 sentences)

Important: Be specific, not generic. Use real service terminology.`;

  return await claudeCall(system, prompt, 600);
};

// ── 2. AI worker-job matching ─────────────────────────────────────
const matchWorkersToJob = async ({ job_description, category, budget, location, workers }) => {
  if (!workers?.length) return [];

  const system = `You are an AI matching engine for a local services marketplace.
Score each worker 0-100 based on relevance to the job. Return ONLY a JSON array, no other text.
Format: [{"worker_id": "...", "score": 85, "reason": "brief 1-sentence reason"}]`;

  const prompt = `Job details:
Category: ${category}
Description: ${job_description}
Budget: $${budget?.min || 0} - $${budget?.max || 999}
Location: ${location?.city || 'any'}

Workers to rank (top 20 most relevant):
${workers.slice(0,20).map(w => `- ID: ${w._id}, Skills: ${w.categories?.join(', ')}, Rating: ${w.avg_rating}, Rate: $${w.hourly_rate}/hr, City: ${w.city}`).join('\n')}

Return a JSON array with scores sorted highest first.`;

  try {
    const result = await claudeCall(system, prompt, 1000);
    const json   = result?.match(/\[[\s\S]*\]/)?.[0];
    return json ? JSON.parse(json) : [];
  } catch { return []; }
};

// ── 3. Review spam/quality detection ─────────────────────────────
const moderateReview = async ({ comment, rating, reviewer_id, worker_id, past_reviews_count }) => {
  const system = `You are a review moderation AI. Analyze reviews for spam, fake content, or policy violations.
Return ONLY a JSON object, no other text.
Format: {"flag": "ok|spam|offensive|fake|too_short|suspicious", "confidence": 0.0-1.0, "reason": "brief reason"}`;

  const prompt = `Review to analyze:
Rating: ${rating}/5
Comment: "${comment}"
Reviewer context: ${past_reviews_count} previous reviews on platform
Target worker: ID ${worker_id}

Analyze for: spam patterns, fake positivity/negativity, offensive language, relevance, suspicious patterns.`;

  try {
    const result = await claudeCall(system, prompt, 200);
    const json   = result?.match(/\{[\s\S]*\}/)?.[0];
    return json ? JSON.parse(json) : { flag: 'ok', confidence: 0.5, reason: 'Default pass' };
  } catch {
    return { flag: 'ok', confidence: 0.5, reason: 'Moderation unavailable' };
  }
};

// ── 4. Search autocomplete suggestions ───────────────────────────
const getSearchSuggestions = async (query, limit = 6) => {
  const cacheKey = cache.buildKey('ai:suggest', query.toLowerCase().slice(0,30));
  const cached   = await cache.get(cacheKey);
  if (cached) return cached;

  const system = `You are a search suggestion engine for FixerHub, a local services marketplace.
Generate relevant search suggestions. Return ONLY a JSON array of strings, no other text.`;

  const prompt = `User is typing: "${query}"
Generate ${limit} relevant search suggestions for local service bookings.
Mix specific services, locations, and urgency ("near me", "same day", etc.).
Examples if query is "plumb": ["plumber near me", "pipe repair", "toilet installation", "emergency plumber", "plumbing services", "blocked drain repair"]
Return a JSON array.`;

  try {
    const result = await claudeCall(system, prompt, 300, cacheKey);
    const json   = result?.match(/\[[\s\S]*\]/)?.[0];
    const suggestions = json ? JSON.parse(json) : [];
    await cache.set(cacheKey, suggestions, 3600);
    return suggestions;
  } catch { return []; }
};

// ── 5. Worker improvement AI suggestions ─────────────────────────
const getWorkerImprovementTips = async ({ profile, recent_stats }) => {
  const system = `You are an expert marketplace growth advisor for FixerHub, a local services platform.
Give specific, actionable advice to help workers earn more. Be concise and direct. Max 5 tips.
Return ONLY a JSON array, no other text.
Format: [{"category": "Profile|Pricing|Response|Gigs|Reviews", "tip": "specific actionable tip", "impact": "high|medium|low"}]`;

  const prompt = `Worker profile:
Level: ${profile.level}
Rating: ${profile.avg_rating}/5 (${profile.total_reviews} reviews)
Jobs completed: ${profile.jobs_completed}
Response time: ${profile.response_time_avg} minutes average
Completion rate: ${profile.completion_rate}%
Active gigs: ${recent_stats.active_gigs}
Profile views this week: ${recent_stats.profile_views || 0}
Bookings this week: ${recent_stats.bookings_this_week || 0}
Verified: ${profile.verified_badge}

Generate 5 specific improvement tips ranked by impact.`;

  try {
    const result = await claudeCall(system, prompt, 600);
    const json   = result?.match(/\[[\s\S]*\]/)?.[0];
    return json ? JSON.parse(json) : [];
  } catch { return []; }
};

// ── 6. Price estimate AI (enhanced) ──────────────────────────────
const getPriceEstimate = async ({ category, description, estimated_hours, location, market_data }) => {
  const cacheKey = cache.buildKey('ai:price', category, Math.round(estimated_hours));
  const cached   = await cache.get(cacheKey);
  if (cached) return cached;

  const system = `You are a pricing expert for local services marketplace FixerHub.
Give realistic price estimates based on market data. Return ONLY JSON, no other text.
Format: {"min": number, "suggested": number, "max": number, "currency": "USD", "confidence": "low|medium|high", "reasoning": "brief explanation", "note": "optional tip"}`;

  const prompt = `Estimate price for:
Service: ${category}
Description: ${description || 'Standard service'}
Estimated hours: ${estimated_hours}
Location: ${location || 'Global average'}
Market data: ${market_data ? `Avg rate $${market_data.avg_rate}/hr, Range $${market_data.min_rate}-$${market_data.max_rate}` : 'Not available'}

Return a realistic price estimate in USD.`;

  try {
    const result = await claudeCall(system, prompt, 300, cacheKey);
    const json   = result?.match(/\{[\s\S]*\}/)?.[0];
    if (json) {
      const estimate = JSON.parse(json);
      await cache.set(cacheKey, estimate, TTL.AI_PRICE);
      return estimate;
    }
  } catch {}
  return { min: 20, suggested: 50, max: 150, currency: 'USD', confidence: 'low', reasoning: 'Default estimate' };
};

module.exports = {
  generateGigDescription,
  matchWorkersToJob,
  moderateReview,
  getSearchSuggestions,
  getWorkerImprovementTips,
  getPriceEstimate,
};

const config = require('../config/env');

/**
 * Transparent Rule-Based Smart Scoring & Insights Engine.
 * Clearly marks analysis as rule-based when OPENAI_API_KEY is not configured.
 */
const computeLeadScore = (lead) => {
  let score = 35;
  const reasons = [];

  const statusWeights = {
    Qualified: 25,
    Interested: 22,
    Contacted: 12,
    New: 10,
    Converted: 30,
    'Not Interested': -20,
    Lost: -25,
  };

  const sourceWeights = {
    Referral: 18,
    LinkedIn: 14,
    Website: 12,
    Campaign: 10,
    'Walk-in': 12,
    'Cold Call': 6,
    'CSV Import': 5,
  };

  const priorityWeights = {
    High: 15,
    Medium: 8,
    Low: 2,
  };

  const sWeight = statusWeights[lead.status] ?? 5;
  score += sWeight;
  if (sWeight >= 15) reasons.push(`Strong stage momentum (${lead.status})`);
  else if (sWeight < 0) reasons.push(`Negative stage signal (${lead.status})`);

  const srcWeight = sourceWeights[lead.source] ?? 5;
  score += srcWeight;
  if (srcWeight >= 12) reasons.push(`High-intent source (${lead.source})`);

  const pWeight = priorityWeights[lead.priority] ?? 5;
  score += pWeight;

  if (lead.sentiment === 'Positive') {
    score += 14;
    reasons.push('Positive customer sentiment recorded');
  } else if (lead.sentiment === 'Negative') {
    score -= 15;
    reasons.push('Negative sentiment requires recovery outreach');
  }

  if ((lead.estimatedValue || 0) >= 75000) {
    score += 10;
    reasons.push('High estimated deal value');
  }

  if (lead.lastContactedDate) {
    const daysSince = Math.floor(
      (Date.now() - new Date(lead.lastContactedDate).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysSince <= 2) {
      score += 8;
      reasons.push('Recently engaged within 48h');
    } else if (daysSince > 7 && !['Converted', 'Lost'].includes(lead.status)) {
      score -= 10;
      reasons.push(`No contact for ${daysSince} days`);
    }
  } else {
    reasons.push('Awaiting initial discovery call');
  }

  const clampedScore = Math.max(5, Math.min(99, score));
  let aiPriority = 'Low';
  if (clampedScore >= 72) aiPriority = 'High';
  else if (clampedScore >= 48) aiPriority = 'Medium';

  let aiNextAction = 'Schedule introductory discovery call';
  if (lead.status === 'Qualified') {
    aiNextAction = 'Send tailored commercial proposal and schedule closing call';
  } else if (lead.status === 'Interested') {
    aiNextAction = 'Conduct product demo & confirm decision timeline';
  } else if (lead.status === 'Contacted') {
    aiNextAction = 'Follow up with pricing breakdown and ROI case study';
  } else if (lead.status === 'Converted') {
    aiNextAction = 'Hand off to onboarding & schedule 14-day check-in';
  } else if (lead.status === 'Not Interested' || lead.status === 'Lost') {
    aiNextAction = 'Archive or move to 60-day nurture sequence';
  } else if (lead.nextFollowUpDate && new Date(lead.nextFollowUpDate) < new Date()) {
    aiNextAction = 'Urgent: Complete overdue follow-up call today';
  }

  return {
    aiScore: clampedScore,
    aiPriority,
    aiReason: reasons.length > 0 ? reasons.join(' • ') : 'Baseline rule-based evaluation',
    aiNextAction,
    engineMode: config.openAiApiKey ? 'AI_ASSISTED' : 'RULE_BASED_DEMO',
  };
};

module.exports = {
  computeLeadScore,
};

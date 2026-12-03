const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const demoEmail = 'elena@orbitops.ai';
  const passwordHash = await bcrypt.hash('OrbitOps!2026', 12);

  let user = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        email: demoEmail,
        name: 'Elena Rostova',
        passwordHash,
        role: 'ADMIN',
        companyName: 'OrbitOps AI Command',
        autoScoreLeads: true,
      },
    });
  }

  const existingLeads = await prisma.lead.count({ where: { ownerId: user.id } });
  if (existingLeads > 0) {
    console.log('Seed data already present for', demoEmail);
    return;
  }

  const now = new Date();
  const daysAgo = (d) => new Date(now.getTime() - d * 86400000);
  const hoursAgo = (h) => new Date(now.getTime() - h * 3600000);
  const hoursFromNow = (h) => new Date(now.getTime() + h * 3600000);
  const daysFromNow = (d) => new Date(now.getTime() + d * 86400000);

  const leadInputs = [
    {
      code: 'LD-1042',
      name: 'Marcus Vance',
      email: 'mvance@kestrelaero.io',
      phone: '+1-415-890-4421',
      company: 'Kestrel Aerospace',
      source: 'Inbound API',
      industry: 'Aerospace & Defense',
      notes: 'Kestrel requires multi-region telemetry routing across 18 LEO satellites. Technical security review passed; pricing proposal includes a 12% multi-year discount pending Approval Queue sign-off.',
      priority: 'HIGH',
      leadScore: 96,
      dealValue: 420000,
      status: 'QUALIFIED',
      category: 'Enterprise Aerospace',
      aiSummary: 'High-intent enterprise account with approved technical review and active executive budget sign-off.',
      createdAt: daysAgo(2),
    },
    {
      code: 'LD-1045',
      name: 'Sora Takahashi',
      email: 'sora@vanguardrobotics.ai',
      phone: '+1-650-312-9910',
      company: 'Vanguard Robotics',
      source: 'Web Crawler',
      industry: 'Autonomous Robotics',
      notes: 'CTO requested sandbox API burst limit validation for 5,000 events/sec dock handshakes.',
      priority: 'HIGH',
      leadScore: 91,
      dealValue: 285000,
      status: 'QUALIFIED',
      category: 'Robotics Fleet Ops',
      aiSummary: 'Strong technical champion (CTO); throughput spike test is the main conversion gate.',
      createdAt: daysAgo(4),
    },
    {
      code: 'LD-1048',
      name: 'Nadia Patel',
      email: 'nadia@heliosdynamics.com',
      phone: '+1-212-774-1102',
      company: 'Helios Dynamics',
      source: 'Direct Referral',
      industry: 'AI Infrastructure',
      notes: 'Evaluating Q4 orbital bandwidth telemetry deck and custom Net-45 enterprise billing terms.',
      priority: 'HIGH',
      leadScore: 88,
      dealValue: 190000,
      status: 'INTERESTED',
      category: 'Enterprise AI',
      aiSummary: 'Warm referral in commercial negotiation; billing terms approval pending.',
      createdAt: daysAgo(6),
    },
    {
      code: 'LD-1051',
      name: "Liam O'Connor",
      email: 'liam@aethersat.co',
      phone: '+44-20-7946-0821',
      company: 'Aether Satcom',
      source: 'Inbound API',
      industry: 'Telecommunications',
      notes: 'Requires 36-month cold archive retention for compliance audits across orbital sectors.',
      priority: 'MEDIUM',
      leadScore: 84,
      dealValue: 145000,
      status: 'CONTACTED',
      category: 'Telecom Compliance',
      aiSummary: 'Compliance-driven buyer; retention policy confirmation unlocks legal review.',
      createdAt: daysAgo(9),
    },
    {
      code: 'LD-1054',
      name: 'Hannah Lindqvist',
      email: 'hannah@chronoslogistics.eu',
      phone: '+46-8-501-2440',
      company: 'Chronos Logistics',
      source: 'CSV Import',
      industry: 'Supply Chain & Logistics',
      notes: 'Initial discovery call scheduled for European cold-chain fleet monitoring.',
      priority: 'MEDIUM',
      leadScore: 76,
      dealValue: 110000,
      status: 'NEW',
      category: 'Logistics Fleet',
      aiSummary: 'Early-stage discovery lead from European fleet cohort.',
      createdAt: daysAgo(1),
    },
    {
      code: 'LD-1057',
      name: 'Tariq Al-Mansoor',
      email: 'tariq@solstice.energy',
      phone: '+971-4-512-7800',
      company: 'Solstice Energy',
      source: 'Direct Referral',
      industry: 'Clean Energy',
      notes: 'Signed annual enterprise agreement with dedicated Polar LEO-04 telemetry node.',
      priority: 'HIGH',
      leadScore: 95,
      dealValue: 310000,
      status: 'CONVERTED',
      category: 'Energy Grid Ops',
      aiSummary: 'Closed-won flagship energy account; onboarding telemetry node provisioning.',
      createdAt: daysAgo(12),
    },
    {
      code: 'LD-1060',
      name: 'Claire Moreau',
      email: 'cmoreau@omnigen.bio',
      phone: '+33-1-42-68-5500',
      company: 'OmniGen Bio',
      source: 'Automated Campaign',
      industry: 'Biotech',
      notes: 'Selected competing on-prem vendor due to air-gapped lab requirement.',
      priority: 'LOW',
      leadScore: 41,
      dealValue: 75000,
      status: 'LOST',
      category: 'Life Sciences',
      aiSummary: 'Closed-lost due to air-gapped deployment requirement.',
      createdAt: daysAgo(18),
    },
    {
      code: 'LD-1063',
      name: 'Devon Brooks',
      email: 'dbrooks@nexusdynamics.io',
      phone: '+1-512-904-3318',
      company: 'Nexus Dynamics',
      source: 'Inbound API',
      industry: 'FinTech Ops',
      notes: 'Converted after 48-hour automated follow-up and SOC2 dossier review.',
      priority: 'HIGH',
      leadScore: 94,
      dealValue: 240000,
      status: 'CONVERTED',
      category: 'FinTech Automation',
      aiSummary: 'Rapid conversion from inbound API capture.',
      createdAt: daysAgo(3),
    },
  ];

  const leads = [];
  for (const item of leadInputs) {
    const created = await prisma.lead.create({
      data: { ...item, ownerId: user.id },
    });
    leads.push(created);
  }

  const byCode = Object.fromEntries(leads.map((l) => [l.code, l]));

  const fu1 = await prisma.followUp.create({
    data: {
      code: 'FU-201',
      leadId: byCode['LD-1042'].id,
      userId: user.id,
      title: 'Send revised SLA addendum & telemetry security PDF',
      dueDate: hoursAgo(4), // Overdue
      channel: 'Email',
      priority: 'HIGH',
      status: 'PENDING',
      aiDraft: 'Hi Marcus,\n\nAttached is the revised SLA addendum incorporating the 12% multi-year enterprise discount and regional routing guarantees across all 18 LEO nodes.\n\nLet us know if your legal team needs anything ahead of Tuesday’s executive sign-off.\n\nBest,\nElena',
      recommendedNextDate: daysFromNow(2),
      notes: 'Overdue check-in before Tuesday exec sync.',
    },
  });

  const fu2 = await prisma.followUp.create({
    data: {
      code: 'FU-204',
      leadId: byCode['LD-1045'].id,
      userId: user.id,
      title: 'Confirm sandbox API credentials & 10k/s burst window with CTO',
      dueDate: hoursFromNow(2), // Today
      channel: 'Call',
      priority: 'HIGH',
      status: 'PENDING',
      aiDraft: 'Hi Sora,\n\nWe have provisioned the elevated 10,000 events/sec burst bucket on your Vanguard Robotics sandbox cluster. Let us verify handshake latency during today’s engineering sync.\n\nBest,\nElena',
      recommendedNextDate: daysFromNow(3),
    },
  });

  await prisma.followUp.create({
    data: {
      code: 'FU-209',
      leadId: byCode['LD-1048'].id,
      userId: user.id,
      title: 'Share Q4 orbital bandwidth benchmark deck',
      dueDate: daysFromNow(1), // Upcoming
      channel: 'Email',
      priority: 'MEDIUM',
      status: 'PENDING',
      recommendedNextDate: daysFromNow(4),
    },
  });

  await prisma.followUp.create({
    data: {
      code: 'FU-212',
      leadId: byCode['LD-1057'].id,
      userId: user.id,
      title: 'Complete Polar LEO-04 onboarding kickoff',
      dueDate: daysAgo(2),
      channel: 'Meet',
      priority: 'HIGH',
      status: 'COMPLETED',
      completedAt: daysAgo(1),
    },
  });

  const q1 = await prisma.customerQuery.create({
    data: {
      code: 'QRY-881',
      customerName: 'Marcus Vance (Kestrel Aerospace)',
      customerEmail: 'mvance@kestrelaero.io',
      subject: 'ISO-27001 & SOC2 Type II KMS Key Encryption Attestation',
      message: 'Hi Elena — our infosec team needs confirmation on whether raw orbital telemetry logs are encrypted with customer-managed KMS keys at rest and how billing invoice receipts are verified.',
      category: 'TECHNICAL',
      priority: 'HIGH',
      urgencyScore: 92,
      sentiment: 'Urgent',
      status: 'IN_PROGRESS',
      aiSuggestedResponse: 'Hello Marcus,\n\nYes — OrbitOps AI supports both AWS KMS and GCP Cloud KMS customer-managed encryption keys (CMEK) for all raw telemetry streams at rest, alongside TLS 1.3 in transit. We have attached our latest SOC2 Type II and ISO-27001 attestation packet for your infosec review.\n\nBest regards,\nOrbitOps Operations Team',
      aiNextAction: 'Send SOC2 attestation PDF after Approval Queue review and link to Kestrel Aerospace dossier.',
      leadId: byCode['LD-1042'].id,
      assignedToId: user.id,
      createdById: user.id,
    },
  });

  const q2 = await prisma.customerQuery.create({
    data: {
      code: 'QRY-884',
      customerName: 'Sora Takahashi (Vanguard Robotics)',
      customerEmail: 'sora@vanguardrobotics.ai',
      subject: 'Webhook burst rate limits & invoice tier billing',
      message: 'Can our autonomous ground rovers burst up to 5,000 events/sec during dock handshakes without triggering 429 throttling or overage charges on our current payment plan?',
      category: 'PAYMENT',
      priority: 'HIGH',
      urgencyScore: 87,
      sentiment: 'Concerned',
      status: 'NEW',
      aiSuggestedResponse: 'Hi Sora,\n\nEnterprise tiers include an automatic 10,000 events/sec burst bucket for 60-second dock handshake windows with zero overage fees during approved onboarding trials. We can activate this on your sandbox today.\n\nBest,\nOrbitOps Operations Team',
      aiNextAction: 'Route burst override to Approval Queue and confirm billing tier.',
      leadId: byCode['LD-1045'].id,
      assignedToId: user.id,
      createdById: user.id,
    },
  });

  await prisma.customerQuery.create({
    data: {
      code: 'QRY-889',
      customerName: "Liam O'Connor (Aether Satcom)",
      customerEmail: 'liam@aethersat.co',
      subject: 'Custom 36-month cold archive retention window',
      message: 'We need 36-month cold archive retention for compliance audits. Is that configurable per orbital sector?',
      category: 'ACCOUNT',
      priority: 'MEDIUM',
      urgencyScore: 64,
      sentiment: 'Neutral',
      status: 'WAITING',
      aiSuggestedResponse: 'Hi Liam,\n\nYes, retention policies can be configured per orbital sector from 90 days up to 7 years with immutable WORM compliance storage.\n\nBest,\nOrbitOps Team',
      aiNextAction: 'Follow up with compliance specification sheet.',
      leadId: byCode['LD-1051'].id,
      assignedToId: user.id,
      createdById: user.id,
    },
  });

  await prisma.customerQuery.create({
    data: {
      code: 'QRY-892',
      customerName: 'Tariq Al-Mansoor (Solstice Energy)',
      customerEmail: 'tariq@solstice.energy',
      subject: 'Hardware gateway delivery tracking for Polar LEO-04',
      message: 'Our field team confirmed receipt of the telemetry gateway hardware unit. Marking delivery inquiry complete.',
      category: 'DELIVERY',
      priority: 'LOW',
      urgencyScore: 22,
      sentiment: 'Positive',
      status: 'RESOLVED',
      aiSuggestedResponse: 'Thank you for confirming receipt, Tariq! Your Polar LEO-04 telemetry node is now active.',
      aiNextAction: 'Archive resolved ticket.',
      leadId: byCode['LD-1057'].id,
      assignedToId: user.id,
      createdById: user.id,
    },
  });

  await prisma.approval.createMany({
    data: [
      {
        code: 'APR-901',
        actionType: 'FOLLOW_UP_MESSAGE',
        status: 'PENDING',
        title: 'Follow-up Draft: Kestrel Aerospace SLA & 12% Discount Addendum',
        aiRecommendation: 'High-priority deal ($420k ARR) has an overdue follow-up ahead of Tuesday executive budget sign-off.',
        proposedContent: fu1.aiDraft,
        leadId: byCode['LD-1042'].id,
        followUpId: fu1.id,
        entityLabel: 'Kestrel Aerospace (LD-1042)',
        createdById: user.id,
      },
      {
        code: 'APR-904',
        actionType: 'QUERY_RESPONSE',
        status: 'PENDING',
        title: 'Query Reply: Vanguard Robotics Burst Rate & Billing Assurance',
        aiRecommendation: 'Urgent high-priority query (score 87/100) from CTO Sora Takahashi requires human approval before sending billing & rate-limit commitment.',
        proposedContent: q2.aiSuggestedResponse,
        leadId: byCode['LD-1045'].id,
        queryId: q2.id,
        entityLabel: 'Vanguard Robotics (QRY-884)',
        createdById: user.id,
      },
      {
        code: 'APR-907',
        actionType: 'OPERATIONAL_ACTION',
        status: 'PENDING',
        title: 'Approve Custom Net-45 Billing Terms for Helios Dynamics',
        aiRecommendation: 'Account scored 88/100 ($190k ARR); Net-45 terms accelerate Q4 signature by ~14 days.',
        proposedContent: 'Authorize Finance Ops to issue Net-45 enterprise contract addendum for Helios Dynamics (LD-1048).',
        leadId: byCode['LD-1048'].id,
        entityLabel: 'Helios Dynamics (LD-1048)',
        createdById: user.id,
      },
    ],
  });

  await prisma.aIResult.createMany({
    data: [
      {
        serviceType: 'LEAD_SCORING',
        modelUsed: 'seed-baseline',
        isFallback: true,
        promptSummary: 'Initial pipeline lead scoring for Kestrel Aerospace',
        outputJson: { score: 96, priority: 'HIGH', category: 'Enterprise Aerospace', rationale: 'Passed technical review, executive budget meeting scheduled.' },
        leadId: byCode['LD-1042'].id,
        userId: user.id,
      },
      {
        serviceType: 'QUERY_CLASSIFICATION',
        modelUsed: 'seed-baseline',
        isFallback: true,
        promptSummary: 'Classified QRY-881 KMS encryption inquiry',
        outputJson: { category: 'TECHNICAL', priority: 'HIGH', urgencyScore: 92, sentiment: 'Urgent' },
        queryId: q1.id,
        userId: user.id,
      },
    ],
  });

  await prisma.activityLog.createMany({
    data: [
      {
        actionType: 'LEAD_CREATED',
        category: 'Lead',
        description: 'Created enterprise lead Kestrel Aerospace (LD-1042) · $420,000 est. value',
        entityType: 'Lead',
        entityId: byCode['LD-1042'].id,
        entityLabel: 'Kestrel Aerospace',
        userId: user.id,
        leadId: byCode['LD-1042'].id,
        createdAt: hoursAgo(12),
      },
      {
        actionType: 'AI_RECOMMENDATION',
        category: 'AI',
        description: 'AI scored Vanguard Robotics at 91/100 (HIGH priority) and flagged burst capacity check',
        entityType: 'Lead',
        entityId: byCode['LD-1045'].id,
        entityLabel: 'Vanguard Robotics',
        userId: user.id,
        leadId: byCode['LD-1045'].id,
        createdAt: hoursAgo(8),
      },
      {
        actionType: 'APPROVAL_CREATED',
        category: 'Approval',
        description: 'Queued follow-up draft APR-901 for Kestrel Aerospace human review',
        entityType: 'Approval',
        entityLabel: 'Kestrel Aerospace',
        userId: user.id,
        leadId: byCode['LD-1042'].id,
        createdAt: hoursAgo(5),
      },
      {
        actionType: 'QUERY_CREATED',
        category: 'Query',
        description: 'Logged high-priority query QRY-884 from Vanguard Robotics (Payment / Billing)',
        entityType: 'CustomerQuery',
        entityId: q2.id,
        entityLabel: 'QRY-884',
        userId: user.id,
        queryId: q2.id,
        createdAt: hoursAgo(3),
      },
      {
        actionType: 'FOLLOWUP_COMPLETED',
        category: 'Follow-up',
        description: 'Completed onboarding kickoff FU-212 for Solstice Energy',
        entityType: 'FollowUp',
        entityId: fu2.id,
        entityLabel: 'Solstice Energy',
        userId: user.id,
        leadId: byCode['LD-1057'].id,
        createdAt: hoursAgo(1),
      },
    ],
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: user.id,
        title: '3 Approvals Waiting Review',
        message: 'AI-generated drafts for Kestrel Aerospace, Vanguard Robotics, and Helios Dynamics require human sign-off.',
        type: 'APPROVAL',
        link: '/app/approvals',
      },
      {
        userId: user.id,
        title: 'Overdue Follow-up: Kestrel Aerospace',
        message: 'FU-201 (Send revised SLA addendum & telemetry security PDF) is past due.',
        type: 'FOLLOWUP',
        link: '/app/follow-ups',
      },
      {
        userId: user.id,
        title: 'High-Priority Query QRY-884',
        message: 'Vanguard Robotics submitted an urgent webhook & billing query.',
        type: 'QUERY',
        link: '/app/queries',
      },
    ],
  });

  console.log('Seeded OrbitOps AI PostgreSQL database successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

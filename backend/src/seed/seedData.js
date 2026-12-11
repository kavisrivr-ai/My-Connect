const dotenv = require('dotenv');
dotenv.config();

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Branch = require('../models/Branch');
const Team = require('../models/Team');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Customer = require('../models/Customer');
const Lead = require('../models/Lead');
const Call = require('../models/Call');
const CallDisposition = require('../models/CallDisposition');
const FollowUp = require('../models/FollowUp');
const Notification = require('../models/Notification');
const TelephonyConfig = require('../models/TelephonyConfig');
const AuditLog = require('../models/AuditLog');
const { computeLeadScore } = require('../services/aiInsightsService');

const daysAgo = (days, hour = 11, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d;
};

const hoursFromNow = (hours) => new Date(Date.now() + hours * 3600 * 1000);

const seedDatabase = async ({ skipConnect = false } = {}) => {
  try {
    if (!skipConnect) {
      await connectDB();
    }

    console.log('[MY CONNECT Seed] Clearing existing collections...');
    await Promise.all([
      Branch.deleteMany({}),
      Team.deleteMany({}),
      User.deleteMany({}),
      Employee.deleteMany({}),
      Customer.deleteMany({}),
      Lead.deleteMany({}),
      Call.deleteMany({}),
      CallDisposition.deleteMany({}),
      FollowUp.deleteMany({}),
      Notification.deleteMany({}),
      TelephonyConfig.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);

    // 1. Central Telephony Configuration (Exactly 2 central numbers)
    await TelephonyConfig.create({
      organizationName: 'MY CONNECT Enterprise',
      provider: 'demo',
      centralIncomingNumber: '+918045670001',
      centralOutgoingNumber: '+918045670002',
      recordingEnabled: true,
      demoModeBanner: true,
      exotelConfig: { sid: '', subdomain: 'api.exotel.com', isConfigured: false },
      plivoConfig: { authId: '', isConfigured: false },
    });

    // 2. Branches (3 branches)
    const branches = await Branch.insertMany([
      {
        name: 'Mumbai Flagship HQ',
        code: 'MUM-HQ',
        location: {
          address: '14th Floor, One BKC, Bandra Kurla Complex',
          city: 'Mumbai',
          state: 'Maharashtra',
          country: 'India',
        },
        managerName: 'Ananya Deshmukh',
        phone: '+91 22 4890 1000',
        email: 'mumbai@myconnect.io',
        status: 'active',
        monthlyLeadTarget: 200,
        monthlyConversionTarget: 40,
        isDemoData: true,
      },
      {
        name: 'Bengaluru Tech Hub',
        code: 'BLR-HUB',
        location: {
          address: 'Level 8, Prestige Tech Park, Outer Ring Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          country: 'India',
        },
        managerName: 'Karthik Rao',
        phone: '+91 80 4890 2000',
        email: 'bengaluru@myconnect.io',
        status: 'active',
        monthlyLeadTarget: 180,
        monthlyConversionTarget: 35,
        isDemoData: true,
      },
      {
        name: 'Delhi NCR Regional',
        code: 'DEL-NCR',
        location: {
          address: 'Tower B, DLF Cyber City, Phase II',
          city: 'Gurugram',
          state: 'Haryana',
          country: 'India',
        },
        managerName: 'Vikramaditya Kapoor',
        phone: '+91 124 4890 3000',
        email: 'delhi@myconnect.io',
        status: 'active',
        monthlyLeadTarget: 160,
        monthlyConversionTarget: 30,
        isDemoData: true,
      },
    ]);

    const [mumBranch, blrBranch, delBranch] = branches;

    // 3. Teams (3 teams)
    const teams = await Team.insertMany([
      {
        name: 'West Enterprise Desk',
        code: 'TEAM-MUM-A',
        branchId: mumBranch._id,
        description: 'Enterprise outbound & inbound conversion squad in Mumbai',
        status: 'active',
        isDemoData: true,
      },
      {
        name: 'South SaaS Growth',
        code: 'TEAM-BLR-A',
        branchId: blrBranch._id,
        description: 'High-velocity SaaS & mid-market telecalling team in Bengaluru',
        status: 'active',
        isDemoData: true,
      },
      {
        name: 'North Strategic Accounts',
        code: 'TEAM-DEL-A',
        branchId: delBranch._id,
        description: 'Regional strategic acquisition desk in Delhi NCR',
        status: 'active',
        isDemoData: true,
      },
    ]);

    const [mumTeam, blrTeam, delTeam] = teams;

    // Helper to create User + Employee atomically
    let extCounter = 1001;
    let empCounter = 1;
    const createAccount = async ({
      name,
      email,
      phone,
      role,
      branchId = null,
      teamId = null,
      availabilityStatus = 'available',
      canAccessRecordings = false,
      canBulkAssignLeads = false,
    }) => {
      const user = await User.create({
        name,
        email,
        password: 'Connect@123',
        phone,
        role,
        branchId,
        teamId,
        isActive: true,
        permissions: {
          canAccessRecordings,
          canExportReports: true,
          canBulkAssignLeads,
        },
        isDemoData: true,
      });

      const employee = await Employee.create({
        employeeId: `MC-EMP-${String(empCounter++).padStart(3, '0')}`,
        userId: user._id,
        fullName: name,
        email,
        phone,
        branchId,
        teamId,
        role,
        extension: String(extCounter++),
        accountStatus: 'active',
        availabilityStatus,
        dailyCallTarget: role === 'employee' ? 45 : 20,
        isDemoData: true,
      });

      user.employeeProfileId = employee._id;
      await user.save();
      return { user, employee };
    };

    // 4. Super Admin + 3 Branch Admins + 3 Team Leaders + 9 Employees
    const superAdmin = await createAccount({
      name: 'Siddharth Malhotra',
      email: 'superadmin@myconnect.io',
      phone: '+91 98200 00001',
      role: 'super_admin',
      branchId: null,
      canAccessRecordings: true,
      canBulkAssignLeads: true,
    });

    const baMum = await createAccount({
      name: 'Ananya Deshmukh',
      email: 'branch.mumbai@myconnect.io',
      phone: '+91 98200 10001',
      role: 'branch_admin',
      branchId: mumBranch._id,
      canAccessRecordings: true,
      canBulkAssignLeads: true,
    });

    const baBlr = await createAccount({
      name: 'Karthik Rao',
      email: 'branch.bengaluru@myconnect.io',
      phone: '+91 98800 20001',
      role: 'branch_admin',
      branchId: blrBranch._id,
      canAccessRecordings: true,
      canBulkAssignLeads: true,
    });

    const baDel = await createAccount({
      name: 'Vikramaditya Kapoor',
      email: 'branch.delhi@myconnect.io',
      phone: '+91 98110 30001',
      role: 'branch_admin',
      branchId: delBranch._id,
      canAccessRecordings: true,
      canBulkAssignLeads: true,
    });

    await Branch.findByIdAndUpdate(mumBranch._id, { managerId: baMum.user._id });
    await Branch.findByIdAndUpdate(blrBranch._id, { managerId: baBlr.user._id });
    await Branch.findByIdAndUpdate(delBranch._id, { managerId: baDel.user._id });

    const tlMum = await createAccount({
      name: 'Rohan Kulkarni',
      email: 'tl.mumbai@myconnect.io',
      phone: '+91 98200 10002',
      role: 'team_leader',
      branchId: mumBranch._id,
      teamId: mumTeam._id,
      canAccessRecordings: false,
      canBulkAssignLeads: true,
    });

    const tlBlr = await createAccount({
      name: 'Meera Nair',
      email: 'tl.bengaluru@myconnect.io',
      phone: '+91 98800 20002',
      role: 'team_leader',
      branchId: blrBranch._id,
      teamId: blrTeam._id,
      canAccessRecordings: true, // Explicitly authorized TL demo
      canBulkAssignLeads: true,
    });

    const tlDel = await createAccount({
      name: 'Arjun Verma',
      email: 'tl.delhi@myconnect.io',
      phone: '+91 98110 30002',
      role: 'team_leader',
      branchId: delBranch._id,
      teamId: delTeam._id,
      canAccessRecordings: false,
      canBulkAssignLeads: true,
    });

    await Team.findByIdAndUpdate(mumTeam._id, { teamLeaderId: tlMum.user._id });
    await Team.findByIdAndUpdate(blrTeam._id, { teamLeaderId: tlBlr.user._id });
    await Team.findByIdAndUpdate(delTeam._id, { teamLeaderId: tlDel.user._id });

    // 9 Employees (3 per branch)
    const empSpecs = [
      { name: 'Priya Sharma', email: 'emp.mumbai1@myconnect.io', phone: '+91 98200 10101', branch: mumBranch, team: mumTeam, avail: 'available' },
      { name: 'Karan Joshi', email: 'emp.mumbai2@myconnect.io', phone: '+91 98200 10102', branch: mumBranch, team: mumTeam, avail: 'on_call' },
      { name: 'Neha Patil', email: 'emp.mumbai3@myconnect.io', phone: '+91 98200 10103', branch: mumBranch, team: mumTeam, avail: 'available' },
      { name: 'Aditya Menon', email: 'emp.bengaluru1@myconnect.io', phone: '+91 98800 20101', branch: blrBranch, team: blrTeam, avail: 'available' },
      { name: 'Sneha Reddy', email: 'emp.bengaluru2@myconnect.io', phone: '+91 98800 20102', branch: blrBranch, team: blrTeam, avail: 'busy' },
      { name: 'Varun Iyer', email: 'emp.bengaluru3@myconnect.io', phone: '+91 98800 20103', branch: blrBranch, team: blrTeam, avail: 'available' },
      { name: 'Ishita Gupta', email: 'emp.delhi1@myconnect.io', phone: '+91 98110 30101', branch: delBranch, team: delTeam, avail: 'available' },
      { name: 'Manish Tiwari', email: 'emp.delhi2@myconnect.io', phone: '+91 98110 30102', branch: delBranch, team: delTeam, avail: 'offline' },
      { name: 'Riya Bansal', email: 'emp.delhi3@myconnect.io', phone: '+91 98110 30103', branch: delBranch, team: delTeam, avail: 'available' },
    ];

    const empAccounts = [];
    for (const spec of empSpecs) {
      const acc = await createAccount({
        name: spec.name,
        email: spec.email,
        phone: spec.phone,
        role: 'employee',
        branchId: spec.branch._id,
        teamId: spec.team._id,
        availabilityStatus: spec.avail,
        canAccessRecordings: false,
        canBulkAssignLeads: false,
      });
      empAccounts.push(acc);
    }

    // 5. Customers (36 realistic customers)
    const sampleCustomers = [
      ['Aarav Mehta', 'Apex FinTech Solutions', 'Mumbai', 'Positive', 'converted'],
      ['Diya Krishnan', 'ZestCloud Systems', 'Bengaluru', 'Positive', 'active'],
      ['Kabir Singhania', 'Nova Retail Group', 'Delhi', 'Neutral', 'prospect'],
      ['Tanya Chatterjee', 'Horizon Logistics', 'Mumbai', 'Positive', 'converted'],
      ['Nikhil Hegde', 'ByteScale AI', 'Bengaluru', 'Positive', 'active'],
      ['Sanya Kapoor', 'MedCore Diagnostics', 'Gurugram', 'Neutral', 'prospect'],
      ['Rohan Agarwal', 'Vanguard Infra', 'Mumbai', 'Negative', 'inactive'],
      ['Shruti Kulkarni', 'GreenGrid Energy', 'Pune', 'Positive', 'converted'],
      ['Devansh Bhatt', 'Kinetix Robotics', 'Bengaluru', 'Neutral', 'active'],
      ['Pooja Nair', 'Silverline Pharma', 'Chennai', 'Positive', 'prospect'],
      ['Gaurav Saxena', 'MetroBuild Corp', 'Noida', 'Neutral', 'active'],
      ['Anjali Venkatesh', 'PulsePay India', 'Bengaluru', 'Positive', 'converted'],
      ['Harshvardhan Roy', 'Eastern Textiles', 'Mumbai', 'Negative', 'prospect'],
      ['Kavya Subramanian', 'CloudNine EdTech', 'Bengaluru', 'Positive', 'active'],
      ['Pranav Deshpande', 'Orbit Manufacturing', 'Mumbai', 'Neutral', 'prospect'],
      ['Simran Kaur', 'NorthStar Imports', 'New Delhi', 'Positive', 'converted'],
      ['Yashwant Rao', 'Deccan AgriTech', 'Hyderabad', 'Neutral', 'active'],
      ['Nandini Bose', 'Lumina Media', 'Mumbai', 'Positive', 'active'],
      ['Akash Malhotra', 'Skyline Aviation', 'Gurugram', 'Positive', 'converted'],
      ['Meghna Pillai', 'Trident Foods', 'Kochi', 'Neutral', 'prospect'],
      ['Saurabh Jain', 'Crest Wealth Advisors', 'Mumbai', 'Positive', 'converted'],
      ['Pallavi Gokhale', 'Aura Hospitality', 'Mumbai', 'Neutral', 'active'],
      ['Vivek Chawla', 'Titan Security', 'Noida', 'Negative', 'inactive'],
      ['Ritika Sen', 'Helios Solar', 'Bengaluru', 'Positive', 'active'],
      ['Deepak Mishra', 'Bharat Freight', 'Delhi', 'Neutral', 'prospect'],
      ['Shreya Banerjee', 'Optima Consulting', 'Mumbai', 'Positive', 'converted'],
      ['Kunal Parekh', 'Vertex Chemicals', 'Ahmedabad', 'Neutral', 'active'],
      ['Aishwarya Murthy', 'CivicSmart Tech', 'Bengaluru', 'Positive', 'converted'],
      ['Tarun Bhatia', 'Pinnacle Auto', 'Gurugram', 'Neutral', 'prospect'],
      ['Bhavna Shetty', 'Coastal Exports', 'Mangaluru', 'Positive', 'active'],
      ['Mohit Khanna', 'Zenith Capital', 'New Delhi', 'Positive', 'converted'],
      ['Swati Acharya', 'Indus BioLabs', 'Bengaluru', 'Neutral', 'prospect'],
      ['Rajeshwar Reddy', 'Summit Telecom', 'Bengaluru', 'Positive', 'active'],
      ['Komal Arora', 'Radiant Interiors', 'Delhi', 'Negative', 'prospect'],
      ['Chetan Shah', 'Nexus E-Commerce', 'Mumbai', 'Positive', 'converted'],
      ['Divya Bhardwaj', 'PrimeCare Clinics', 'Gurugram', 'Positive', 'active'],
    ];

    const customers = [];
    for (let i = 0; i < sampleCustomers.length; i += 1) {
      const [name, company, location, sentiment, status] = sampleCustomers[i];
      const emp = empAccounts[i % empAccounts.length];
      const phone = `+9198${String(30000000 + i * 112233).slice(0, 8)}`;
      const email = `${name.toLowerCase().replace(/\s+/g, '.')}@${company.toLowerCase().replace(/[^a-z]/g, '')}.in`;

      const cust = await Customer.create({
        customerCode: `CUST-2026-${String(i + 1).padStart(3, '0')}`,
        name,
        phone,
        email,
        company,
        location,
        assignedEmployeeId: emp.user._id,
        branchId: emp.employee.branchId,
        status,
        sentiment,
        internalNotes: [
          {
            text: `Initial enterprise discovery completed for ${company}.`,
            sentiment,
            createdBy: emp.user._id,
            createdByName: emp.user.name,
            createdAt: daysAgo((i % 10) + 1, 14, 15),
          },
        ],
        isDemoData: true,
      });
      customers.push(cust);
    }

    // 6. Leads (48 leads across all statuses & sources)
    const leadStatuses = ['New', 'Contacted', 'Interested', 'Qualified', 'Converted', 'Not Interested', 'Lost'];
    const leadSources = ['Website', 'Referral', 'Cold Call', 'LinkedIn', 'Campaign', 'Walk-in'];
    const priorities = ['High', 'Medium', 'Low'];

    const leads = [];
    for (let i = 0; i < 48; i += 1) {
      const cust = customers[i % customers.length];
      const emp = empAccounts[i % empAccounts.length];
      const status = leadStatuses[i % leadStatuses.length];
      const source = leadSources[i % leadSources.length];
      const priority = priorities[i % priorities.length];
      const createdAt = daysAgo(i % 45, 10 + (i % 7), 15);
      const lastContacted = status === 'New' ? null : daysAgo(i % 6, 15, 30);

      const draft = {
        leadId: `LD-2026-${String(1001 + i)}`,
        customerId: cust._id,
        customerName: cust.name,
        phone: cust.phone,
        email: cust.email,
        company: cust.company,
        location: cust.location,
        source,
        assignedEmployeeId: emp.user._id,
        branchId: emp.employee.branchId,
        teamId: emp.employee.teamId,
        priority,
        status,
        estimatedValue: 35000 + (i % 8) * 18000,
        lastContactedDate: lastContacted,
        nextFollowUpDate: status === 'Converted' || status === 'Lost' ? null : hoursFromNow((i % 5) * 12 - 10),
        sentiment: cust.sentiment,
        notes: `${cust.company} evaluating MY CONNECT enterprise cloud telephony suite.`,
        timeline: [
          {
            action: 'LEAD_CREATED',
            description: `Lead imported from ${source} channel`,
            performedBy: emp.user._id,
            performedByName: emp.user.name,
            createdAt,
          },
        ],
        isDemoData: true,
      };

      const scoreInfo = computeLeadScore(draft);
      Object.assign(draft, {
        aiScore: scoreInfo.aiScore,
        aiPriority: scoreInfo.aiPriority,
        aiReason: scoreInfo.aiReason,
        aiNextAction: scoreInfo.aiNextAction,
      });

      const lead = await Lead.create({ ...draft, createdAt });
      leads.push(lead);
    }

    // 7. Calls (38 realistic call records across past 7 days + today) & CallDispositions
    const callOutcomes = ['Interested', 'Call Back', 'Converted', 'No Answer', 'Busy', 'Not Interested'];
    const calls = [];
    for (let i = 0; i < 38; i += 1) {
      const lead = leads[i % leads.length];
      const emp = empAccounts[i % empAccounts.length];
      const dayOffset = i < 10 ? 0 : (i % 6) + 1;
      const direction = i % 3 === 0 ? 'incoming' : 'outgoing';
      const centralNumber = direction === 'incoming' ? '+918045670001' : '+918045670002';

      let status = 'completed';
      if (i % 7 === 4) status = 'missed';
      else if (i % 11 === 9) status = 'busy';

      const durationSeconds = status === 'completed' ? 45 + (i % 9) * 32 : 0;
      const startedAt = daysAgo(dayOffset, 9 + (i % 9), (i * 7) % 55);
      const answeredAt = status === 'completed' ? new Date(startedAt.getTime() + 4000) : null;
      const endedAt = new Date(startedAt.getTime() + (durationSeconds + 4) * 1000);

      const callSid = `DEMO-SEED-${String(2000 + i)}`;
      const call = await Call.create({
        callSid,
        direction,
        centralNumber,
        customerPhone: lead.phone,
        customerName: lead.customerName,
        customerId: lead.customerId,
        leadId: lead._id,
        employeeId: emp.user._id,
        employeeExtension: emp.employee.extension,
        branchId: emp.employee.branchId,
        teamId: emp.employee.teamId,
        provider: 'demo',
        isDemoCall: true,
        status,
        startedAt,
        answeredAt,
        endedAt,
        durationSeconds,
        dispositionRequired: true,
        dispositionCompleted: true,
        recording: {
          available: status === 'completed',
          isDemo: true,
          storageKey: status === 'completed' ? `demo-recordings/${emp.employee.branchId}/${callSid}.meta.json` : '',
          durationSeconds,
          status: status === 'completed' ? 'ready_demo' : 'unavailable',
          requestedAt: startedAt,
          simulatedTranscript:
            status === 'completed'
              ? `[DEMO RECORDING METADATA] Call ${callSid} • Agent Ext ${emp.employee.extension} (${emp.user.name}) spoke with ${lead.customerName} (${lead.phone}) for ${durationSeconds}s regarding ${lead.company} onboarding.`
              : '',
        },
        isDemoData: true,
      });

      const outcome =
        status === 'missed'
          ? 'No Answer'
          : status === 'busy'
            ? 'Busy'
            : callOutcomes[i % callOutcomes.length];

      const disp = await CallDisposition.create({
        callId: call._id,
        leadId: lead._id,
        customerId: lead.customerId,
        employeeId: emp.user._id,
        branchId: emp.employee.branchId,
        outcome,
        customerResponse:
          status === 'completed'
            ? `Customer discussed ${lead.company} telecalling requirements and pricing tier.`
            : 'Attempted connection via central outgoing line.',
        sentiment: i % 5 === 0 ? 'Negative' : i % 2 === 0 ? 'Positive' : 'Neutral',
        notes: 'Logged automatically post-call in MY CONNECT Demo Mode.',
        leadStatusUpdatedTo: lead.status,
        followUpRequired: outcome === 'Call Back' || outcome === 'Interested',
        isDemoData: true,
      });

      call.dispositionId = disp._id;
      await call.save();
      calls.push(call);
    }

    // 8. Follow-ups (Overdue, Today, Upcoming, Completed)
    for (let i = 0; i < 18; i += 1) {
      const lead = leads[i];
      const emp = empAccounts[i % empAccounts.length];
      let scheduledAt = hoursFromNow((i - 5) * 6);
      let status = 'pending';
      if (i < 4) {
        scheduledAt = hoursFromNow(-(i + 2) * 5);
        status = 'overdue';
      } else if (i >= 14) {
        scheduledAt = daysAgo(1, 16, 0);
        status = 'completed';
      }

      await FollowUp.create({
        title: `Follow-up: ${lead.customerName} (${lead.company})`,
        leadId: lead._id,
        customerId: lead.customerId,
        employeeId: emp.user._id,
        branchId: emp.employee.branchId,
        teamId: emp.employee.teamId,
        scheduledAt,
        priority: i % 3 === 0 ? 'High' : i % 2 === 0 ? 'Medium' : 'Low',
        status,
        notes: `Review proposal & central telephony onboarding timeline with ${lead.customerName}.`,
        completedAt: status === 'completed' ? new Date() : null,
        isDemoData: true,
      });
    }

    // 9. Notifications & Audit Logs
    await Notification.insertMany([
      {
        recipientId: superAdmin.user._id,
        type: 'system',
        title: 'MY CONNECT Demo Environment Ready',
        message: 'Central telephony running in DEMO CALL MODE with 3 active branches.',
        link: '/settings',
        isDemoData: true,
      },
      {
        recipientId: empAccounts[0].user._id,
        branchId: mumBranch._id,
        type: 'lead_assigned',
        title: 'High-Priority Lead Assigned',
        message: 'Aarav Mehta (Apex FinTech Solutions) assigned to your pipeline.',
        link: '/leads',
        isDemoData: true,
      },
      {
        recipientId: empAccounts[0].user._id,
        branchId: mumBranch._id,
        type: 'overdue_followup',
        title: 'Overdue Follow-up Alert',
        message: 'You have an overdue follow-up requiring attention today.',
        link: '/follow-ups',
        isDemoData: true,
      },
    ]);

    await AuditLog.insertMany([
      {
        actorId: superAdmin.user._id,
        actorName: superAdmin.user.name,
        actorRole: 'super_admin',
        action: 'TELEPHONY_CONFIG_UPDATED',
        targetType: 'TelephonyConfig',
        description: 'Configured Central Incoming (+918045670001) & Central Outgoing (+918045670002) in DEMO mode',
        isDemoData: true,
      },
      {
        actorId: baMum.user._id,
        actorName: baMum.user.name,
        actorRole: 'branch_admin',
        branchId: mumBranch._id,
        action: 'LEADS_IMPORTED',
        targetType: 'Lead',
        description: 'Seeded demonstration enterprise pipeline for Mumbai Flagship HQ',
        isDemoData: true,
      },
      {
        actorId: empAccounts[0].user._id,
        actorName: empAccounts[0].user.name,
        actorRole: 'employee',
        branchId: mumBranch._id,
        action: 'CALL_DISPOSITION',
        targetType: 'CallDisposition',
        description: 'Completed call disposition and scheduled follow-up for Apex FinTech Solutions',
        isDemoData: true,
      },
    ]);

    console.log('[MY CONNECT Seed] Successfully seeded enterprise demo dataset!');
    console.log('  - Branches: 3 | Teams: 3 | Employees/Users: 16');
    console.log(`  - Customers: ${customers.length} | Leads: ${leads.length} | Calls: ${calls.length}`);
  } catch (error) {
    console.error('[MY CONNECT Seed Error]', error);
    throw error;
  }
};

const seedIfEmpty = async () => {
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    console.log('[MY CONNECT] Empty database detected on startup. Seeding demo dataset...');
    await seedDatabase({ skipConnect: true });
  }
};

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { seedDatabase, seedIfEmpty };

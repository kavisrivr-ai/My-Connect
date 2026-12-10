import { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import toast from 'react-hot-toast';
import { BarChart3, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatCard } from '../components/ui/StatCard';
import { TableSkeleton } from '../components/ui/Feedback';

export const ReportsPage = () => {
  const { user, selectedBranchId } = useAuth();
  const [report, setReport] = useState(null);
  const [branches, setBranches] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    branchId: selectedBranchId || 'all',
    employeeId: 'all',
    startDate: '',
    endDate: '',
  });

  useEffect(() => {
    setFilters((f) => ({ ...f, branchId: selectedBranchId || 'all' }));
  }, [selectedBranchId]);

  const loadReports = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.branchId && filters.branchId !== 'all') params.append('branchId', filters.branchId);
      if (filters.employeeId && filters.employeeId !== 'all') params.append('employeeId', filters.employeeId);
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);

      const reqs = [api.get(`/reports?${params.toString()}`), api.get('/branches')];
      if (user?.role !== 'employee') reqs.push(api.get('/employees'));
      const [repRes, brRes, empRes] = await Promise.all(reqs);

      setReport(repRes.data.data);
      setBranches(brRes.data.data || []);
      if (empRes) setEmployees(empRes.data.data || []);
    } catch {
      toast.error('Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [filters.branchId, filters.employeeId]);

  const exportCSV = () => {
    if (!report) return;
    const ws = XLSX.utils.json_to_sheet(report.employeeBreakdown);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MY_CONNECT_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    toast.success('Exported CSV report');
  };

  const exportExcel = () => {
    if (!report) return;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([report.summary]), 'Summary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report.branchBreakdown), 'Branch_Report');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report.employeeBreakdown), 'Employee_Report');
    XLSX.writeFile(wb, `MY_CONNECT_Enterprise_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success('Exported Excel (.xlsx) workbook');
  };

  const exportPDF = () => {
    if (!report) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('MY CONNECT — Enterprise Telecalling & CRM Report', 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()} | User: ${user?.name}`, 14, 25);

    autoTable(doc, {
      startY: 32,
      head: [['Metric', 'Value', 'Metric', 'Value']],
      body: [
        ['Total Calls', report.summary.totalCalls, 'Answered Calls', report.summary.answeredCalls],
        ['Incoming / Outgoing', `${report.summary.incomingCalls} / ${report.summary.outgoingCalls}`, 'Missed / Failed', `${report.summary.missedCalls} / ${report.summary.failedCalls}`],
        ['Avg Call Duration', `${report.summary.avgCallDuration}s`, 'Conversion Rate', `${report.summary.conversionRate}%`],
        ['Total Leads', report.summary.totalLeads, 'Converted Leads', report.summary.convertedLeads],
      ],
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 10,
      head: [['Employee', 'Ext', 'Branch', 'Calls', 'Answered', 'Leads', 'Converted', 'Conv %']],
      body: report.employeeBreakdown.map((e) => [
        e.fullName,
        e.extension,
        e.branchName,
        e.totalCalls,
        e.answeredCalls,
        e.totalLeads,
        e.convertedLeads,
        `${e.conversionRate}%`,
      ]),
    });

    doc.save(`MY_CONNECT_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
    toast.success('Exported PDF report');
  };

  if (loading || !report) return <TableSkeleton rows={6} />;

  const { summary, branchBreakdown, employeeBreakdown } = report;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Reports & Analytics</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Organization, branch, and employee performance exports in CSV, Excel, and PDF
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={exportCSV} className="enterprise-btn-secondary text-xs">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={exportExcel} className="enterprise-btn-secondary text-xs">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Excel
          </button>
          <button type="button" onClick={exportPDF} className="enterprise-btn-primary text-xs">
            <FileText className="w-3.5 h-3.5" /> Export PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="enterprise-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Start Date</label>
          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            className="enterprise-input text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">End Date</label>
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            className="enterprise-input text-xs"
          />
        </div>
        {user?.role === 'super_admin' && (
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Branch</label>
            <select
              value={filters.branchId}
              onChange={(e) => setFilters({ ...filters, branchId: e.target.value })}
              className="enterprise-select text-xs"
            >
              <option value="all">All Branches</option>
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {user?.role !== 'employee' && (
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Employee</label>
            <select
              value={filters.employeeId}
              onChange={(e) => setFilters({ ...filters, employeeId: e.target.value })}
              className="enterprise-select text-xs"
            >
              <option value="all">All Employees</option>
              {employees.map((e) => (
                <option key={e._id} value={e.userId}>
                  {e.fullName}
                </option>
              ))}
            </select>
          </div>
        )}
        <button type="button" onClick={loadReports} className="enterprise-btn-primary text-xs">
          Apply Filters
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Total Calls" value={summary.totalCalls} subtitle={`${summary.incomingCalls} In / ${summary.outgoingCalls} Out`} accent="blue" />
        <StatCard title="Answered" value={summary.answeredCalls} subtitle={`${summary.missedCalls} missed • ${summary.failedCalls} failed`} accent="emerald" />
        <StatCard title="Avg Duration" value={`${summary.avgCallDuration}s`} subtitle="Connected calls" accent="violet" />
        <StatCard title="Lead Conversion" value={`${summary.conversionRate}%`} subtitle={`${summary.convertedLeads}/${summary.totalLeads} leads`} accent="navy" />
        <StatCard title="Follow-ups" value={summary.totalFollowUps} subtitle={`${summary.completedFollowUps} done • ${summary.overdueFollowUps} overdue`} accent="amber" />
      </div>

      {/* Chart */}
      {branchBreakdown.length > 0 && (
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-navy-900 mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-electric-600" />
            Branch Call & Lead Comparison
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branchBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="branchCode" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="totalCalls" name="Total Calls" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="answeredCalls" name="Answered" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="totalLeads" name="Leads" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Employee Breakdown Table */}
      <div className="enterprise-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-navy-900">Employee Productivity Report</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Calls</th>
                <th className="px-4 py-3">Answered</th>
                <th className="px-4 py-3">Missed</th>
                <th className="px-4 py-3">Avg Duration</th>
                <th className="px-4 py-3">Leads</th>
                <th className="px-4 py-3">Converted</th>
                <th className="px-4 py-3">Conv Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employeeBreakdown.map((e) => (
                <tr key={e.employeeId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-semibold text-navy-900">
                    {e.fullName} <span className="text-slate-400 font-normal">(#{e.extension})</span>
                  </td>
                  <td className="px-4 py-2.5">{e.branchName}</td>
                  <td className="px-4 py-2.5">{e.totalCalls}</td>
                  <td className="px-4 py-2.5 text-emerald-600 font-semibold">{e.answeredCalls}</td>
                  <td className="px-4 py-2.5 text-rose-600">{e.missedCalls}</td>
                  <td className="px-4 py-2.5">{e.avgDuration}s</td>
                  <td className="px-4 py-2.5">{e.totalLeads}</td>
                  <td className="px-4 py-2.5 font-semibold">{e.convertedLeads}</td>
                  <td className="px-4 py-2.5 font-bold text-electric-600">{e.conversionRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

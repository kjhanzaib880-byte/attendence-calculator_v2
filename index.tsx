
import React, { useState, useMemo } from 'react';
import ReactDOM from 'react-dom/client';
import { 
  FileText, 
  Settings as SettingsIcon, 
  Users, 
  Upload, 
  Calendar, 
  CheckCircle2, 
  AlertCircle,
  Clock,
  DollarSign,
  Search,
  RefreshCw,
  PlusCircle,
  Trash2
} from 'lucide-react';
import { 
  addDays, 
  differenceInMinutes, 
  format, 
  isAfter, 
  isBefore, 
  setHours, 
  setMinutes, 
  startOfDay, 
  parseISO 
} from 'date-fns';

// --- CONSOLIDATED TYPES ---

interface AttendanceLog {
  id: string;
  department: string;
  employeeName: string;
  employeeId: string;
  dateTime: Date;
}

interface ShiftConfig {
  startTime: string; // HH:mm (24h)
  endTime: string;   // HH:mm (24h)
  gracePeriodMinutes: number;
  hourlyRate: number;
}

interface DailyReport {
  date: string; // YYYY-MM-DD
  checkIn: string | null; 
  checkOut: string | null; 
  totalHours: number;
  extraHours: number;
  lateMinutes: number;
  isMissingLogs: boolean;
  isLate: boolean;
}

interface EmployeeMonthlyReport {
  employeeId: string;
  employeeName: string;
  department: string;
  dailyReports: DailyReport[];
  totalWorkedHours: number;
  totalLateArrivals: number;
  totalSalary: number;
  totalExtraHours: number;
}

// --- CONSOLIDATED LOGIC (Formerly in Services) ---

const parseRawAttendanceData = (rawText: string): AttendanceLog[] => {
  const lines = rawText.trim().split('\n');
  const logs: AttendanceLog[] = [];
  const startIndex = lines[0].toLowerCase().includes('name') ? 1 : 0;

  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    // Split by tabs or multiple spaces (common in machine exports)
    let parts = line.split(/\t+/);
    if (parts.length < 4) parts = line.split(/\s{2,}/);
    
    if (parts.length >= 4) {
      const [dept, name, id, dtStr] = parts;
      const date = new Date(dtStr);
      if (!isNaN(date.getTime())) {
        logs.push({
          id: Math.random().toString(36).substr(2, 9),
          department: dept.trim(),
          employeeName: name.trim(),
          employeeId: id.trim(),
          dateTime: date
        });
      }
    }
  }
  return logs;
};

const calculateMonthlyReport = (
  employeeId: string,
  logs: AttendanceLog[],
  config: ShiftConfig,
  year: number,
  month: number
): EmployeeMonthlyReport => {
  const employeeLogs = logs.filter(l => l.employeeId === employeeId);
  const employeeName = employeeLogs.length > 0 ? employeeLogs[0].employeeName : 'Unknown';
  const department = employeeLogs.length > 0 ? employeeLogs[0].department : 'N/A';

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dailyReports: DailyReport[] = [];

  const [startH, startM] = config.startTime.split(':').map(Number);
  const [endH, endM] = config.endTime.split(':').map(Number);

  for (let day = 1; day <= daysInMonth; day++) {
    const currentDate = new Date(year, month, day);
    const dateStr = format(currentDate, 'yyyy-MM-dd');

    // Night Shift Logic: Create a 24h window starting 12:00 PM today to catch 
    // evening check-ins and next-day early morning check-outs.
    const windowStart = setMinutes(setHours(startOfDay(currentDate), 12), 0);
    const windowEnd = addDays(windowStart, 1);

    const logsInWindow = employeeLogs
      .filter(l => isAfter(l.dateTime, windowStart) && isBefore(l.dateTime, windowEnd))
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());

    let checkIn: Date | null = logsInWindow.length > 0 ? logsInWindow[0].dateTime : null;
    let checkOut: Date | null = logsInWindow.length > 1 ? logsInWindow[logsInWindow.length - 1].dateTime : null;

    const shiftStartTime = setMinutes(setHours(startOfDay(currentDate), startH), startM);
    const shiftEndTimeBase = setMinutes(setHours(startOfDay(currentDate), endH), endM);
    const shiftEndTime = endH < startH ? addDays(shiftEndTimeBase, 1) : shiftEndTimeBase;

    let totalHours = 0;
    let lateMinutes = 0;
    let extraHours = 0;
    let isLate = false;

    if (checkIn && checkOut) {
      totalHours = Math.max(0, differenceInMinutes(checkOut, checkIn) / 60);
      const lateDiff = differenceInMinutes(checkIn, shiftStartTime);
      if (lateDiff > config.gracePeriodMinutes) {
        lateMinutes = lateDiff;
        isLate = true;
      }
      const standardDuration = differenceInMinutes(shiftEndTime, shiftStartTime) / 60;
      extraHours = Math.max(0, totalHours - standardDuration);
    }

    dailyReports.push({
      date: dateStr,
      checkIn: checkIn ? format(checkIn, 'HH:mm') : null,
      checkOut: checkOut ? format(checkOut, 'HH:mm') : null,
      totalHours: Number(totalHours.toFixed(2)),
      extraHours: Number(extraHours.toFixed(2)),
      lateMinutes,
      isLate,
      isMissingLogs: (!!checkIn && !checkOut) || (!checkIn && !!checkOut)
    });
  }

  const totalWorkedHours = dailyReports.reduce((sum, r) => sum + r.totalHours, 0);
  const totalLateArrivals = dailyReports.filter(r => r.isLate).length;
  const totalExtraHours = dailyReports.reduce((sum, r) => sum + r.extraHours, 0);

  return {
    employeeId,
    employeeName,
    department,
    dailyReports,
    totalWorkedHours: Number(totalWorkedHours.toFixed(2)),
    totalLateArrivals,
    totalSalary: Number((totalWorkedHours * config.hourlyRate).toFixed(2)),
    totalExtraHours: Number(totalExtraHours.toFixed(2))
  };
};

// --- COMPONENTS ---

const StatCard: React.FC<{ icon: React.ReactNode; label: string; value: string; color: string }> = ({ icon, label, value, color }) => (
  <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center space-x-5 hover:shadow-md transition-shadow">
    <div className={`p-4 rounded-2xl ${color}`}>
      {React.cloneElement(icon as React.ReactElement, { className: 'w-6 h-6' })}
    </div>
    <div>
      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">{label}</p>
      <p className="text-2xl font-black text-gray-900">{value}</p>
    </div>
  </div>
);

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'upload' | 'report' | 'settings'>('upload');
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [manualLogs, setManualLogs] = useState<AttendanceLog[]>([]);
  const [config, setConfig] = useState<ShiftConfig>({
    startTime: '17:00',
    endTime: '02:00',
    gracePeriodMinutes: 15,
    hourlyRate: 15.00
  });
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [reportDate, setReportDate] = useState<string>(format(new Date(), 'yyyy-MM'));
  const [currentReport, setCurrentReport] = useState<EmployeeMonthlyReport | null>(null);

  const employees = useMemo(() => {
    const map = new Map<string, {name: string, dept: string}>();
    logs.forEach(l => map.set(l.employeeId, {name: l.employeeName, dept: l.department}));
    return Array.from(map.entries()).map(([id, info]) => ({ id, ...info }));
  }, [logs]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setLogs(parseRawAttendanceData(content));
      setActiveTab('report');
    };
    reader.readAsText(file);
  };

  const buildReport = () => {
    if (!selectedEmployeeId) return;
    const [year, month] = reportDate.split('-').map(Number);
    const report = calculateMonthlyReport(selectedEmployeeId, [...logs, ...manualLogs], config, year, month - 1);
    setCurrentReport(report);
  };

  const handleManualEdit = (date: string, type: 'checkIn' | 'checkOut', value: string) => {
    if (!currentReport) return;
    const [h, m] = value.split(':').map(Number);
    const [startH] = config.startTime.split(':').map(Number);
    let finalDateTime = setMinutes(setHours(parseISO(date), h), m);
    
    // Cross-midnight correction for manual entry
    if (h < startH && type === 'checkOut') {
      finalDateTime = addDays(finalDateTime, 1);
    }

    setManualLogs(prev => [...prev, {
      id: `manual-${Date.now()}`,
      employeeId: selectedEmployeeId,
      employeeName: currentReport.employeeName,
      department: currentReport.department,
      dateTime: finalDateTime
    }]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center space-x-3">
          <div className="bg-indigo-600 p-2 rounded-lg shadow-lg shadow-indigo-100">
            <FileText className="text-white w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">HR Payroll Portal</h1>
        </div>
        <nav className="flex space-x-1 bg-gray-100 p-1 rounded-xl">
          {[
            { id: 'upload', icon: <Upload />, label: 'Upload' },
            { id: 'report', icon: <Users />, label: 'Reports' },
            { id: 'settings', icon: <SettingsIcon />, label: 'Settings' }
          ].map((tab) => (
            <button 
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === tab.id ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              {React.cloneElement(tab.icon as React.ReactElement, { className: 'w-4 h-4 mr-2' })} {tab.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 p-6 max-w-7xl mx-auto w-full">
        {activeTab === 'upload' && (
          <div className="max-w-2xl mx-auto mt-12 text-center">
            <div className="bg-white p-12 rounded-3xl border-2 border-dashed border-gray-300 hover:border-indigo-400 transition-colors cursor-pointer relative group shadow-sm">
              <input type="file" onChange={handleFileUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
              <div className="flex flex-col items-center">
                <div className="bg-indigo-50 p-4 rounded-full mb-4 group-hover:scale-110 transition-transform">
                  <Upload className="w-12 h-12 text-indigo-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Process Attendance Logs</h2>
                <p className="text-gray-500 max-w-md mx-auto">Drop your HR thumb machine export here. We handle night shifts automatically.</p>
              </div>
            </div>
            {logs.length > 0 && (
              <div className="mt-8 bg-green-50 text-green-700 px-4 py-3 rounded-xl flex items-center justify-center space-x-2 border border-green-100">
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-medium">{logs.length} data points successfully parsed.</span>
              </div>
            )}
          </div>
        )}

        {activeTab === 'report' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-wrap gap-4 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Select Employee</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select 
                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={selectedEmployeeId}
                    onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  >
                    <option value="">Choose from list...</option>
                    {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name} ({emp.id})</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Month</label>
                <input type="month" className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none" value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
              </div>
              <button onClick={buildReport} className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-2.5 rounded-xl font-bold transition-all shadow-md flex items-center">
                <Calendar className="w-4 h-4 mr-2" /> Build Report
              </button>
              <button onClick={buildReport} className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-2.5 rounded-xl font-bold transition-all flex items-center">
                <RefreshCw className="w-4 h-4 mr-2" /> Recalculate
              </button>
            </div>

            {currentReport && (
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard icon={<Clock />} label="Hours Worked" value={`${currentReport.totalWorkedHours}h`} color="bg-blue-50 text-blue-600" />
                  <StatCard icon={<AlertCircle />} label="Late Arrivals" value={currentReport.totalLateArrivals.toString()} color="bg-amber-50 text-amber-600" />
                  <StatCard icon={<PlusCircle />} label="Overtime Hours" value={`${currentReport.totalExtraHours}h`} color="bg-emerald-50 text-emerald-600" />
                  <StatCard icon={<DollarSign />} label="Estimated Pay" value={`$${currentReport.totalSalary.toLocaleString()}`} color="bg-indigo-50 text-indigo-600" />
                </div>

                <div className="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                    <h3 className="font-bold text-gray-800">{currentReport.employeeName} — {format(parseISO(reportDate + '-01'), 'MMMM yyyy')}</h3>
                    <button onClick={() => setManualLogs([])} className="text-red-500 hover:text-red-600 text-xs font-bold uppercase tracking-wider flex items-center">
                      <Trash2 className="w-3.5 h-3.5 mr-1" /> Reset All Changes
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-white border-b border-gray-50 text-xs font-bold text-gray-400 uppercase">
                        <tr>
                          <th className="px-6 py-4">Day</th>
                          <th className="px-6 py-4">In Time</th>
                          <th className="px-6 py-4">Out Time</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4 text-right">Work Hours</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {currentReport.dailyReports.map((row) => (
                          <tr key={row.date} className={`hover:bg-gray-50/50 transition-colors ${row.isMissingLogs ? 'bg-rose-50/30' : ''}`}>
                            <td className="px-6 py-4 font-medium text-gray-500">{format(parseISO(row.date), 'EEE d')}</td>
                            <td className="px-6 py-4">
                              <input type="time" value={row.checkIn || ''} onChange={(e) => handleManualEdit(row.date, 'checkIn', e.target.value)} className="bg-transparent border-b border-gray-200 focus:border-indigo-500 outline-none w-20 text-gray-900" />
                            </td>
                            <td className="px-6 py-4">
                              <input type="time" value={row.checkOut || ''} onChange={(e) => handleManualEdit(row.date, 'checkOut', e.target.value)} className="bg-transparent border-b border-gray-200 focus:border-indigo-500 outline-none w-20 text-gray-900" />
                            </td>
                            <td className="px-6 py-4">
                              {row.isMissingLogs ? <span className="text-[10px] font-bold bg-rose-100 text-rose-700 px-2 py-1 rounded-full uppercase">PUNCH ERROR</span> :
                               row.isLate ? <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-2 py-1 rounded-full uppercase">LATE</span> :
                               row.totalHours > 0 ? <span className="text-[10px] font-bold bg-green-100 text-green-700 px-2 py-1 rounded-full uppercase">OK</span> :
                               <span className="text-[10px] font-bold bg-gray-100 text-gray-400 px-2 py-1 rounded-full uppercase">OFF</span>}
                            </td>
                            <td className="px-6 py-4 text-right font-bold text-gray-700">{row.totalHours > 0 ? `${row.totalHours}h` : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-xl mx-auto space-y-8 bg-white p-10 rounded-3xl shadow-sm border border-gray-100">
            <h2 className="text-2xl font-black text-gray-900 flex items-center">
              <SettingsIcon className="w-6 h-6 mr-3 text-indigo-600" /> Shift & Pay Policy
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Shift Start</label>
                <input type="time" className="w-full px-4 py-3 bg-slate-50 border border-gray-200 rounded-xl" value={config.startTime} onChange={(e) => setConfig(p => ({ ...p, startTime: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Shift End</label>
                <input type="time" className="w-full px-4 py-3 bg-slate-50 border border-gray-200 rounded-xl" value={config.endTime} onChange={(e) => setConfig(p => ({ ...p, endTime: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Grace Period (min)</label>
                <input type="number" className="w-full px-4 py-3 bg-slate-50 border border-gray-200 rounded-xl" value={config.gracePeriodMinutes} onChange={(e) => setConfig(p => ({ ...p, gracePeriodMinutes: +e.target.value }))} />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Hourly Rate ($)</label>
                <input type="number" step="0.01" className="w-full px-4 py-3 bg-slate-50 border border-gray-200 rounded-xl" value={config.hourlyRate} onChange={(e) => setConfig(p => ({ ...p, hourlyRate: +e.target.value }))} />
              </div>
            </div>
            <div className="bg-indigo-50/50 p-5 rounded-2xl text-sm text-indigo-700 leading-relaxed border border-indigo-100">
              The system automatically shifts logic to "Night Mode" if the end time is earlier than the start time.
            </div>
            <button onClick={() => setActiveTab('report')} className="w-full bg-indigo-600 text-white py-4 rounded-xl font-black shadow-lg shadow-indigo-100 hover:scale-[1.02] active:scale-95 transition-all">Apply Global Settings</button>
          </div>
        )}
      </main>
    </div>
  );
};

const rootElement = document.getElementById('root');
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(<React.StrictMode><App /></React.StrictMode>);
}

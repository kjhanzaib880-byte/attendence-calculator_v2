
import React, { useState, useEffect, useMemo } from 'react';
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
import { AttendanceLog, ShiftConfig, EmployeeMonthlyReport, DailyReport } from './types';
import { parseRawAttendanceData } from './services/attendanceParser';
import { calculateMonthlyReport } from './services/attendanceCalculator';
import { format, parseISO, setHours, setMinutes } from 'date-fns';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'upload' | 'report' | 'settings'>('upload');
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [config, setConfig] = useState<ShiftConfig>({
    startTime: '17:00',
    endTime: '02:00',
    gracePeriodMinutes: 15,
    hourlyRate: 15.00
  });
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [reportDate, setReportDate] = useState<string>(format(new Date(), 'yyyy-MM'));
  const [currentReport, setCurrentReport] = useState<EmployeeMonthlyReport | null>(null);
  const [manualLogs, setManualLogs] = useState<AttendanceLog[]>([]);

  // Unique list of employees from logs for the dropdown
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
      const parsed = parseRawAttendanceData(content);
      setLogs(parsed);
      setActiveTab('report');
    };
    reader.readAsText(file);
  };

  const buildReport = () => {
    if (!selectedEmployeeId) return;
    const [year, month] = reportDate.split('-').map(Number);
    const combinedLogs = [...logs, ...manualLogs];
    const report = calculateMonthlyReport(selectedEmployeeId, combinedLogs, config, year, month - 1);
    setCurrentReport(report);
  };

  const updateReport = () => {
    buildReport();
  };

  const handleManualEdit = (date: string, type: 'checkIn' | 'checkOut', value: string) => {
    if (!currentReport) return;
    
    // Create a new log entry to override or supplement
    const [h, m] = value.split(':').map(Number);
    const logDate = parseISO(date);
    let finalDateTime = setMinutes(setHours(logDate, h), m);
    
    // If it's a check-out and the time is very early (e.g. 02:00 AM), it might actually be the NEXT day
    // Our shift logic handles this by creating a window. 
    // To make it simple, we just ensure the date corresponds correctly.
    // However, the calculator logic uses a 12PM-12PM window.
    // If user enters 02:00 for checkOut, it's actually next calendar day.
    const [startH] = config.startTime.split(':').map(Number);
    if (h < startH && type === 'checkOut') {
      finalDateTime = setMinutes(setHours(parseISO(date), h), m);
      // Wait, if shift starts at 5 PM on the 1st and ends at 2 AM on the 2nd.
      // The log for that shift must have a date/time on the 2nd at 2 AM.
      finalDateTime = setMinutes(setHours(new Date(finalDateTime.getTime() + 86400000), h), m);
    }

    const newManualLog: AttendanceLog = {
      id: `manual-${Date.now()}`,
      employeeId: selectedEmployeeId,
      employeeName: currentReport.employeeName,
      department: currentReport.department,
      dateTime: finalDateTime
    };

    setManualLogs(prev => [...prev, newManualLog]);
  };

  const resetManualLogs = () => {
    setManualLogs([]);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center space-x-3">
          <div className="bg-indigo-600 p-2 rounded-lg">
            <FileText className="text-white w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">HR Attendance Portal</h1>
        </div>
        <nav className="flex space-x-1 bg-gray-100 p-1 rounded-xl">
          <button 
            onClick={() => setActiveTab('upload')}
            className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'upload' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <Upload className="w-4 h-4 mr-2" /> Upload
          </button>
          <button 
            onClick={() => setActiveTab('report')}
            className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'report' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <Users className="w-4 h-4 mr-2" /> Reports
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'settings' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <SettingsIcon className="w-4 h-4 mr-2" /> Shift Config
          </button>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto p-6 max-w-7xl mx-auto w-full">
        {activeTab === 'upload' && (
          <div className="max-w-2xl mx-auto mt-12 text-center">
            <div className="bg-white p-12 rounded-3xl border-2 border-dashed border-gray-300 hover:border-indigo-400 transition-colors cursor-pointer relative group">
              <input 
                type="file" 
                accept=".txt,.csv,.xlsx" 
                onChange={handleFileUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <div className="flex flex-col items-center">
                <div className="bg-indigo-50 p-4 rounded-full mb-4 group-hover:scale-110 transition-transform">
                  <Upload className="w-12 h-12 text-indigo-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Upload Attendance Sheet</h2>
                <p className="text-gray-500 max-w-md mx-auto">
                  Drag and drop your HR thumb machine export file here. Supports .txt, .csv, and standard Excel formats.
                </p>
                <div className="mt-8 flex gap-4">
                  <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-xs font-medium">Auto-Parsing</span>
                  <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-xs font-medium">Midnight Handling</span>
                </div>
              </div>
            </div>
            {logs.length > 0 && (
              <div className="mt-8 bg-green-50 text-green-700 px-4 py-3 rounded-xl flex items-center justify-center space-x-2">
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-medium">{logs.length} logs successfully loaded!</span>
              </div>
            )}
          </div>
        )}

        {activeTab === 'report' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-wrap gap-4 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Employee</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select 
                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all"
                    value={selectedEmployeeId}
                    onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  >
                    <option value="">Select an employee...</option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id}>{emp.name} ({emp.id})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Month</label>
                <input 
                  type="month" 
                  className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                />
              </div>
              <button 
                onClick={buildReport}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-2.5 rounded-xl font-semibold transition-all shadow-lg shadow-indigo-200 flex items-center"
              >
                <Calendar className="w-4 h-4 mr-2" /> Build Report
              </button>
              <button 
                onClick={updateReport}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-2.5 rounded-xl font-semibold transition-all flex items-center"
              >
                <RefreshCw className="w-4 h-4 mr-2" /> Update
              </button>
            </div>

            {currentReport && (
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Stats */}
                <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard icon={<Clock />} label="Total Hours" value={`${currentReport.totalWorkedHours}h`} color="blue" />
                  <StatCard icon={<AlertCircle />} label="Late Arrivals" value={currentReport.totalLateArrivals.toString()} color="orange" />
                  <StatCard icon={<PlusCircle />} label="Extra Hours" value={`${currentReport.totalExtraHours}h`} color="emerald" />
                  <StatCard icon={<DollarSign />} label="Estimated Salary" value={`$${currentReport.totalSalary}`} color="indigo" />
                </div>

                {/* Table */}
                <div className="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                    <h3 className="font-bold text-gray-800">Monthly Attendance: {currentReport.employeeName}</h3>
                    <button 
                      onClick={resetManualLogs}
                      className="text-red-500 hover:text-red-600 text-sm font-semibold flex items-center"
                    >
                      <Trash2 className="w-4 h-4 mr-1" /> Clear Manual Overrides
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="text-xs font-semibold text-gray-400 uppercase tracking-wider bg-white">
                          <th className="px-6 py-4">Date</th>
                          <th className="px-6 py-4">Check In</th>
                          <th className="px-6 py-4">Check Out</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4">Work Hours</th>
                          <th className="px-6 py-4">Late (min)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {currentReport.dailyReports.map((row) => (
                          <tr key={row.date} className={`hover:bg-gray-50 transition-colors ${row.isMissingLogs ? 'bg-red-50/30' : ''}`}>
                            <td className="px-6 py-4 font-medium text-gray-600">
                              {format(parseISO(row.date), 'EEE, MMM d')}
                            </td>
                            <td className="px-6 py-4">
                              <input 
                                type="time" 
                                value={row.checkIn || ''} 
                                onChange={(e) => handleManualEdit(row.date, 'checkIn', e.target.value)}
                                className={`bg-transparent border-b-2 border-transparent focus:border-indigo-500 outline-none w-24 ${!row.checkIn ? 'text-red-400 placeholder-red-300' : 'text-gray-900'}`}
                                placeholder="00:00"
                              />
                            </td>
                            <td className="px-6 py-4">
                              <input 
                                type="time" 
                                value={row.checkOut || ''} 
                                onChange={(e) => handleManualEdit(row.date, 'checkOut', e.target.value)}
                                className={`bg-transparent border-b-2 border-transparent focus:border-indigo-500 outline-none w-24 ${!row.checkOut ? 'text-red-400 placeholder-red-300' : 'text-gray-900'}`}
                                placeholder="00:00"
                              />
                            </td>
                            <td className="px-6 py-4">
                              {row.isMissingLogs ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                  Missing Log
                                </span>
                              ) : row.isLate ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                                  Late
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                  On Time
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 font-semibold text-gray-700">
                              {row.totalHours}h
                            </td>
                            <td className="px-6 py-4">
                              <span className={row.lateMinutes > 0 ? 'text-red-500 font-bold' : 'text-gray-400'}>
                                {row.lateMinutes}
                              </span>
                            </td>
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
          <div className="max-w-xl mx-auto space-y-8 bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
            <h2 className="text-2xl font-bold text-gray-900 flex items-center">
              <SettingsIcon className="w-6 h-6 mr-3 text-indigo-600" />
              Shift Parameters
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Shift Start Time</label>
                <input 
                  type="time" 
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all"
                  value={config.startTime}
                  onChange={(e) => setConfig(prev => ({ ...prev, startTime: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Shift End Time</label>
                <input 
                  type="time" 
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all"
                  value={config.endTime}
                  onChange={(e) => setConfig(prev => ({ ...prev, endTime: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Grace Period (Min)</label>
                <input 
                  type="number" 
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all"
                  value={config.gracePeriodMinutes}
                  onChange={(e) => setConfig(prev => ({ ...prev, gracePeriodMinutes: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Hourly Rate ($)</label>
                <input 
                  type="number" 
                  step="0.01"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all"
                  value={config.hourlyRate}
                  onChange={(e) => setConfig(prev => ({ ...prev, hourlyRate: Number(e.target.value) }))}
                />
              </div>
            </div>
            <div className="bg-blue-50 p-4 rounded-xl flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-blue-700">
                Night shift logic is enabled. If the end time is earlier than the start time (e.g., 2 AM vs 5 PM), the system automatically handles midnight date transitions.
              </p>
            </div>
            <button 
              onClick={() => setActiveTab('report')}
              className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all"
            >
              Apply Settings
            </button>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-100 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center text-sm text-gray-400 gap-4">
          <p>© 2025 Attendance Pro • Designed for Night Shifts</p>
          <div className="flex space-x-6">
            <a href="#" className="hover:text-gray-600 transition-colors">Privacy</a>
            <a href="#" className="hover:text-gray-600 transition-colors">Documentation</a>
            <a href="#" className="hover:text-gray-600 transition-colors">Support</a>
          </div>
        </div>
      </footer>
    </div>
  );
};

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: 'blue' | 'orange' | 'emerald' | 'indigo';
}

const StatCard: React.FC<StatCardProps> = ({ icon, label, value, color }) => {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600',
    orange: 'bg-orange-50 text-orange-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    indigo: 'bg-indigo-50 text-indigo-600',
  };

  return (
    <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center space-x-5 hover:shadow-md transition-shadow">
      <div className={`p-4 rounded-2xl ${colorClasses[color]}`}>
        {React.cloneElement(icon as React.ReactElement, { className: 'w-6 h-6' })}
      </div>
      <div>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">{label}</p>
        <p className="text-2xl font-black text-gray-900">{value}</p>
      </div>
    </div>
  );
};

export default App;

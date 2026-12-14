import React, { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Document, Page, Text, View, StyleSheet, PDFViewer, PDFDownloadLink, Image, pdf } from '@react-pdf/renderer';
import { Loader2, School, Users, CheckCircle, Search, Menu, X, Upload, Shield, UserCog, Plus, BookOpen, Trash2, GraduationCap, Archive, LayoutDashboard, Lock } from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

// ==================== CONFIGURATION ====================
const supabaseUrl = process.env.REACT_APP_SUPABASE_URL || 'https://ghlnenmfwlpwlqdrbean.supabase.co';
const supabaseKey = process.env.REACT_APP_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdobG5lbm1md2xwd2xxZHJiZWFuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ0MTE0MDQsImV4cCI6MjA3OTk4NzQwNH0.rNILUdI035c4wl4kFkZFP4OcIM_t7bNMqktKm25d5Gg';
const supabase = createClient(supabaseUrl, supabaseKey);

// ==================== SUPABASE HEARTBEAT ====================
// Pings every 2 minutes across multiple tables to prevent free-tier auto-pause
const useSupabaseHeartbeat = () => {
  useEffect(() => {
    const beat = async () => {
      try {
        await supabase.from('schools').select('id').limit(1);
        await supabase.from('students').select('id').limit(1);
        await supabase.from('results').select('id').limit(1);
      } catch (_) {}
    };
    beat(); // immediate ping on mount
    const interval = setInterval(beat, 2 * 60 * 1000); // every 2 min
    return () => clearInterval(interval);
  }, []);
};

// ==================== TERM CONTEXT ====================
const TermContext = createContext({ term: 'term1_2026_2027', setTerm: () => {} });
const useTerm = () => useContext(TermContext);

const TERM_LABELS = {
  term2: '2nd Term',
  term3: '3rd Term',
  term1_2026_2027: '1st Term 2026/2027'
};

// ==================== CONSTANTS ====================
const BEHAVIORS = ['RESPECT', 'RESPONSIBILITY', 'EMPATHY', 'SELF DISCIPLINE', 'COOPERATION', 'LEADERSHIP', 'HONESTY'];
const RATINGS = ['5', '4', '3', '2', '1'];

// ==================== GRADING ====================
const getGrade = (score, max) => {
  const percent = (score / max) * 100;
  if (percent >= 80) return { g: 'A', r: 'Excellent' };
  if (percent >= 70) return { g: 'B', r: 'Very Good' };
  if (percent >= 60) return { g: 'C', r: 'Good' };
  if (percent >= 50) return { g: 'P', r: 'Pass' };
  return { g: 'F', r: 'Needs Improvement' };
};

const getTutorRemark = (avg) => {
  const s = parseFloat(avg);
  if (s >= 85) return "An exceptionally brilliant performance! Keep up the high standard of excellence!";
  if (s >= 80) return "Excellent results! Your hard work and dedication are truly paying off!";
  if (s >= 75) return "A stellar performance! You have shown remarkable focus this term!";
  if (s >= 70) return "A very good result! Your diligence is reflected in these impressive grades!";
  if (s >= 65) return "A strong academic showing! Your commitment to learning is clear!";
  if (s >= 60) return "A good performance! You have the potential to reach even greater heights!";
  if (s >= 55) return "A satisfactory result! Focus more on your strengths to boost your scores!";
  if (s >= 50) return "A fair result! More focus and discipline are needed in your core subjects!";
  if (s >= 45) return "An average performance! You must strive for a more consistent study habit!";
  if (s >= 40) return "A weak performance! Significant improvement is needed in your weak areas!";
  return "A very poor result! You must put in much more effort to succeed next term!";
};

const getPrincipalRemark = (avg) => {
  const s = parseFloat(avg);
  if (s >= 85) return "Outstanding academic leadership! You are a role model for your peers!";
  if (s >= 80) return "Excellent academic standing! A very promising and talented student!";
  if (s >= 75) return "Highly commendable results! You are a great credit to this institution!";
  if (s >= 70) return "Very impressive results! Maintain this momentum and aim for the top!";
  if (s >= 65) return "Good progress! I am pleased with your academic growth this term!";
  if (s >= 60) return "Good work! There is still room for improvement to reach the peak!";
  if (s >= 55) return "Steady progress! Keep pushing yourself to exceed your current limits!";
  if (s >= 50) return "Passable! You are encouraged to study harder and seek help where needed!";
  if (s >= 40) return "Below expectations! Urgent academic intervention and focus are required!";
  return "Poor performance! A drastic change in attitude toward your studies is needed!";
};

// ==================== PDF STYLES ====================
const pdfStyles = StyleSheet.create({
  page: { padding: 40, fontSize: 9, fontFamily: 'Helvetica', color: '#334155' },
  header: { borderBottom: '2pt solid #4338ca', paddingBottom: 15, marginBottom: 20, flexDirection: 'row', alignItems: 'center' },
  logo: { width: 65, height: 65, marginRight: 15 },
  schoolInfo: { flex: 1 },
  schoolName: { fontSize: 20, fontWeight: 'bold', color: '#4338ca', marginBottom: 2 },
  subHeader: { fontSize: 8, color: '#64748b', marginBottom: 2 },
  reportBadge: { marginTop: 5, fontSize: 8, fontWeight: 'bold', color: '#4338ca' },
  bioSection: { flexDirection: 'row', marginBottom: 20, gap: 10 },
  bioBox: { flex: 1, padding: 12, backgroundColor: '#f8fafc', borderRadius: 8, border: '0.5pt solid #e2e8f0' },
  bioRow: { flexDirection: 'row', marginBottom: 4 },
  label: { width: 75, color: '#64748b', fontSize: 7, textTransform: 'uppercase', fontWeight: 'bold' },
  value: { flex: 1, fontWeight: 'bold', fontSize: 9, color: '#1e293b' },
  table: { marginTop: 5, border: '0.5pt solid #e2e8f0', borderRadius: 4, overflow: 'hidden' },
  th: { backgroundColor: '#4338ca', color: '#ffffff', flexDirection: 'row', padding: 8, fontWeight: 'bold', fontSize: 8 },
  tr: { flexDirection: 'row', borderBottom: '0.5pt solid #e2e8f0', padding: 7, alignItems: 'center' },
  tdSubject: { flex: 3, fontWeight: 'bold' },
  td: { flex: 1, textAlign: 'center' },
  behaviorTitle: { fontSize: 8, fontWeight: 'bold', color: '#4338ca', marginTop: 20, marginBottom: 8, textTransform: 'uppercase' },
  behaviorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  behaviorItem: { width: '23%', padding: 6, backgroundColor: '#f8fafc', borderRadius: 4, border: '0.5pt solid #e2e8f0' },
  remarksBox: { marginTop: 15, padding: 12, border: '0.5pt solid #e2e8f0', borderRadius: 8, backgroundColor: '#ffffff' },
  remarksHeader: { fontSize: 7, fontWeight: 'bold', color: '#64748b', textTransform: 'uppercase', marginBottom: 4 },
  remarksText: { fontSize: 9, lineHeight: 1.4, color: '#334155' },
  footer: { marginTop: 'auto', flexDirection: 'row', justifyContent: 'space-between', paddingTop: 20 },
  sigLine: { borderTop: '0.5pt solid #334155', width: 140, textAlign: 'center', paddingTop: 5 },
  sigText: { fontSize: 7, color: '#64748b', textTransform: 'uppercase' },
  footnote: { fontSize: 6, color: '#ef4444', textAlign: 'center', marginTop: 15, fontStyle: 'italic' }
});

const ResultPDF = ({ school, student, results = [], comments, type = 'full', termLabel = '2nd Term' }) => {
  const isMid = type === 'mid';
  const totalScore = results.reduce((acc, r) => acc + (parseFloat(isMid ? r.scores?.ca : r.total) || 0), 0);
  const possible = (results?.length || 0) * (isMid ? 40 : 100);
  const avg = results?.length > 0 ? ((totalScore / possible) * 100).toFixed(1) : 0;
  const isApproved = comments?.submission_status === 'approved';
  const finalTutorRemark = (comments?.tutor_comment || getTutorRemark(avg));
  const finalPrincipalRemark = (comments?.principal_comment || getPrincipalRemark(avg));

  return (
    <Document>
      <Page size="A4" style={pdfStyles.page}>
        <View style={pdfStyles.header}>
          {school?.logo_url && <Image src={school.logo_url} style={pdfStyles.logo} />}
          <View style={pdfStyles.schoolInfo}>
            <Text style={pdfStyles.schoolName}>{school?.name?.toUpperCase() || 'SPRINGFORTH ACADEMY'}</Text>
            <Text style={pdfStyles.subHeader}>{school?.address || 'Address Not Configured'}</Text>
            <Text style={pdfStyles.subHeader}>{school?.contact_info || 'Contact Not Configured'}</Text>
            <Text style={pdfStyles.reportBadge}>
              {isMid ? `MID-TERM CA REPORT — ${termLabel.toUpperCase()}` : `TERMINAL ACADEMIC REPORT — ${termLabel.toUpperCase()}`}
            </Text>
          </View>
        </View>

        <View style={pdfStyles.bioSection}>
          <View style={pdfStyles.bioBox}>
            <View style={pdfStyles.bioRow}><Text style={pdfStyles.label}>Student</Text><Text style={pdfStyles.value}>{student?.name}</Text></View>
            <View style={pdfStyles.bioRow}><Text style={pdfStyles.label}>Adm No</Text><Text style={pdfStyles.value}>{student?.admission_no}</Text></View>
            <View style={pdfStyles.bioRow}><Text style={pdfStyles.label}>Class</Text><Text style={pdfStyles.value}>{student?.classes?.name || '---'}</Text></View>
            <View style={pdfStyles.bioRow}><Text style={pdfStyles.label}>Days Open</Text><Text style={pdfStyles.value}>{comments?.total_days || comments?.behaviors?.total_days || '---'}</Text></View>
          </View>
          <View style={pdfStyles.bioBox}>
            <View style={pdfStyles.bioRow}><Text style={pdfStyles.label}>Average</Text><Text style={pdfStyles.value}>{avg}%</Text></View>
            <View style={pdfStyles.bioRow}><Text style={pdfStyles.label}>Grade</Text><Text style={pdfStyles.value}>{getGrade(totalScore, possible).g}</Text></View>
            <View style={pdfStyles.bioRow}><Text style={pdfStyles.label}>Times Present</Text><Text style={pdfStyles.value}>{comments?.present || comments?.behaviors?.present || '---'}</Text></View>
            <View style={pdfStyles.bioRow}><Text style={pdfStyles.label}>Times Absent</Text><Text style={pdfStyles.value}>{comments?.absent || comments?.behaviors?.absent || '---'}</Text></View>
          </View>
        </View>

        <View style={pdfStyles.table}>
          <View style={pdfStyles.th}>
            <Text style={pdfStyles.tdSubject}>Academic Subjects</Text>
            <Text style={pdfStyles.td}>CA (40)</Text>
            {!isMid && <Text style={pdfStyles.td}>EXAM (60)</Text>}
            <Text style={pdfStyles.td}>TOTAL</Text>
            <Text style={pdfStyles.td}>GRADE</Text>
          </View>
          {results.map((r, i) => {
            const rowTotal = isMid ? r.scores?.ca : r.total;
            const rowMax = isMid ? 40 : 100;
            return (
              <View key={i} style={pdfStyles.tr}>
                <Text style={pdfStyles.tdSubject}>{r.subjects?.name || 'Subject'}</Text>
                <Text style={pdfStyles.td}>{r.scores?.ca || 0}</Text>
                {!isMid && <Text style={pdfStyles.td}>{r.scores?.exam || 0}</Text>}
                <Text style={pdfStyles.td}>{rowTotal || 0}</Text>
                <Text style={pdfStyles.td}>{getGrade(rowTotal, rowMax).g}</Text>
              </View>
            );
          })}
        </View>

        <Text style={pdfStyles.behaviorTitle}>Behavioral Traits & Personal Development</Text>
        <View style={pdfStyles.behaviorGrid}>
          {BEHAVIORS.map(b => (
            <View key={b} style={pdfStyles.behaviorItem}>
              <Text style={{ fontSize: 6, color: '#64748b', marginBottom: 2 }}>{b}</Text>
              <Text style={{ fontWeight: 'bold', fontSize: 9 }}>{comments?.behaviors?.[b] || '-'}</Text>
            </View>
          ))}
        </View>

        <View style={pdfStyles.remarksBox}>
          <Text style={pdfStyles.remarksHeader}>Form Tutor's Remark</Text>
          <Text style={pdfStyles.remarksText}>{finalTutorRemark}</Text>
        </View>
        <View style={pdfStyles.remarksBox}>
          <Text style={pdfStyles.remarksHeader}>Principal's Remark</Text>
          <Text style={pdfStyles.remarksText}>{finalPrincipalRemark}</Text>
        </View>

        <View style={pdfStyles.footer}>
          <View style={pdfStyles.sigLine}><Text style={pdfStyles.sigText}>Form Tutor</Text></View>
          <View style={pdfStyles.sigLine}><Text style={pdfStyles.sigText}>Principal</Text></View>
        </View>

        {!isApproved && <Text style={pdfStyles.footnote}>* result not approved</Text>}
      </Page>
    </Document>
  );
};

// ==================== TEACHER DASHBOARD ====================
const TeacherDashboard = () => {
  const { term } = useTerm();
  const [school, setSchool] = useState(null);
  const [classList, setClassList] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [scores, setScores] = useState({});
  const [currentResults, setCurrentResults] = useState([]);
  const [commentData, setCommentData] = useState({ behaviors: {}, total_days: '', present: '', absent: '' });
  const [preview, setPreview] = useState(null);
  const [tab, setTab] = useState('scores');
  const [side, setSide] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  const [archive, setArchive] = useState({});
  const [refresh, setRefresh] = useState(0);
  const browsing = !!selectedStudent?.archiveView;
  const isLocked = term === 'term2' || browsing;
  const displayedSubjects = browsing ? currentResults.map(r => ({
    id: r.subject_id, name: r.subjects?.name || 'Archived subject'
  })) : subjects;

  useEffect(() => {
    if (term !== 'term3' || !school) return;
    let cancelled = false;
    setArchive({});
    async function loadArchive() {
      try {
        const rows = [];
        for (;;) {
          const { data } = await supabase.from('students')
            .select('*, classes(name), results!inner(term)')
            .eq('school_id', school.id).eq('results.term', 'term3')
            .order('name').order('id').range(rows.length, rows.length + 99).throwOnError();
          if (cancelled) return;
          if (!data.length) break;
          rows.push(...data);
        }
        setArchive({rows});
      } catch (error) {
        if (!cancelled) setArchive({error: error.message});
      }
    }
    loadArchive();
    return () => { cancelled = true; };
  }, [term, school, refresh]);

  const init = useCallback(async () => {
    const { data: schools } = await supabase.from('schools').select('*').limit(1);
    if (!schools || schools.length === 0) return;
    const s = schools[0];
    const { data: c } = await supabase.from('classes').select('*').eq('school_id', s.id).order('name');
    setSchool(s); setClassList(c || []);
  }, []);

  useEffect(() => { init(); }, [init]);

  const request = React.useRef(0);
  const [loaded, setLoaded] = useState(null);
  const [saving, setSaving] = useState(false);
  const ready = selectedStudent && loaded?.student === selectedStudent.id && loaded.term === term;
  const selectStu = useCallback(async (s) => {
    const token = ++request.current;
    setLoaded(null);
    setPreview(null);
    setSelectedStudent(s); setSide(false);
    try {
      const { data: rs } = await supabase.from('results').select('*, subjects(name)').eq('student_id', s.id).eq('term', term).throwOnError();
      const { data: co } = await supabase.from('comments').select('*').eq('student_id', s.id).eq('term', term).maybeSingle().throwOnError();
      if (token !== request.current) return;
      setCurrentResults(rs || []);
      setScores(rs?.reduce((a, r) => ({ ...a, [r.subject_id]: r.scores }), {}) || {});
      setCommentData(co ? {
        ...co,
        behaviors: co.behaviors || {},
        total_days: co.total_days || co.behaviors?.total_days || '',
        present: co.present || co.behaviors?.present || '',
        absent: co.absent || co.behaviors?.absent || '',
        submission_status: co.submission_status || 'draft'
      } : { behaviors: {}, submission_status: 'draft', total_days: '', present: '', absent: '' });
      setLoaded({student: s.id, term});
    } catch (err) {
      if (token === request.current) setLoaded({error: err.message});
    }
  }, [term]);

  // Re-load student data when term switches
  useEffect(() => {
    if (selectedStudent?.archiveView) {
      ++request.current;
      setSelectedStudent(null);
      setPreview(null);
      setLoaded(null);
    } else if (selectedStudent) selectStu(selectedStudent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term]);

  const loadClass = async (id) => {
    const token = ++request.current; setSelectedStudent(null); setLoaded(null); setStudents([]); setSubjects([]);
    setSelectedClassId(id);
    const { data: st } = await supabase.from('students').select('*, classes(name)').eq('class_id', id);
    const { data: sub } = await supabase.from('subjects').select('*').eq('class_id', id);
    if (request.current !== token) return;
    setStudents(st || []); setSubjects(sub || []); setSelectedStudent(null);
  };

  const saveResults = async () => {
    if (isLocked || !ready || saving) return;
    const token = request.current;
    setSaving(true);
    try {
      const ups = subjects.map(s => {
        const sc = scores[s.id] || { ca: 0, exam: 0 };
        return {
          student_id: selectedStudent.id,
          subject_id: s.id,
          term,
          scores: sc,
          total: (parseFloat(sc.ca) || 0) + (parseFloat(sc.exam) || 0)
        };
      });
      // Update only rows that were loaded. Never erase a term before saving.
      const additions = [];
      for (const row of ups) {
        const matches = currentResults.filter(r => r.subject_id === row.subject_id);
        if (matches.length > 1) throw new Error('Duplicate scores found for this subject.');
        if (!matches.length) {
          if (scores[row.subject_id]) additions.push(row);
          continue;
        }
        if (JSON.stringify(matches[0].scores) === JSON.stringify(row.scores)) continue;
        await supabase.from('results').update({scores: row.scores, total: row.total})
          .eq('student_id', row.student_id).eq('subject_id', row.subject_id)
          .eq('term', term).select('subject_id').single().throwOnError();
      }
      if (additions.length) await supabase.from('results').insert(additions).throwOnError();
      const finalBehaviors = { ...(commentData.behaviors || {}), total_days: commentData.total_days, present: commentData.present, absent: commentData.absent };
      const commentPayload = {
        student_id: selectedStudent.id,
        school_id: school.id,
        term,
        tutor_comment: commentData.tutor_comment || '',
        behaviors: finalBehaviors,
        submission_status: 'pending'
      };
      if (commentData.id) commentPayload.id = commentData.id;
      const { error } = await supabase.from('comments').upsert(commentPayload, { onConflict: 'student_id,term' });
      if (error) throw error;
      alert("Saved Successfully!"); if (token === request.current) await selectStu(selectedStudent);
    } catch (e) { alert("Save incomplete. Reload before retrying. " + e.message); } finally { setSaving(false); }
  };

  const downloadWholeSchoolZip = async () => {
    if (!school?.id) return;
    const choice = window.confirm("Download FULL TERM reports? (Click 'Cancel' for MID-TERM reports)");
    const zipType = choice ? 'full' : 'mid';
    setIsZipping(true);
    try {
      const zip = new JSZip();
      const readPages = async (query) => {
        const rows = [];
        for (;;) {
          const {data} = await query().range(rows.length, rows.length + 499).throwOnError();
          if (!data.length) return rows;
          rows.push(...data);
        }
      };
      const allSt = await readPages(() => supabase.from('students').select('*, classes(name)')
        .eq('school_id', school.id).order('id'));
      const allRes = [], allCom = [];
      for (let i = 0; i < allSt.length; i += 50) {
        const ids = allSt.slice(i, i + 50).map(s => s.id);
        allRes.push(...await readPages(() => supabase.from('results').select('*, subjects(*)')
          .in('student_id', ids).eq('term', term).order('student_id').order('subject_id')));
        allCom.push(...await readPages(() => supabase.from('comments').select('*')
          .in('student_id', ids).eq('term', term).order('student_id')));
      }
      if (!allRes.length) throw new Error('No scores returned for this term.');
      for (const student of allSt) {
        const studentResults = allRes.filter(r => r.student_id === student.id);
        if (term === 'term3' && !studentResults.length) continue;
        const studentComments = allCom.find(c => c.student_id === student.id) || { behaviors: {} };
        const className = student.classes?.name || 'General';
        const blob = await pdf(
          <ResultPDF school={school} student={student} results={studentResults} comments={studentComments} type={zipType} termLabel={TERM_LABELS[term] || term} />
        ).toBlob();
        zip.folder(className).file(`${student.name.replace(/\s+/g, '_')}_${student.admission_no || student.id}_Result.pdf`, blob);
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const safeTermName = (TERM_LABELS[term] || term).replace(/\s+/g, '_').replace(/[/\\?%*:|"<>]/g, '-');
      saveAs(content, `${school.name.replace(/\s+/g, '_')}_${safeTermName}_${zipType.toUpperCase()}_Reports.zip`);
    } catch (err) { alert("ZIP Error: " + err.message); } finally { setIsZipping(false); }
  };

  return (
    <div className="flex h-screen bg-slate-50">
      {/* ── Sidebar ── */}
      <div className={`fixed lg:static inset-y-0 left-0 w-72 bg-indigo-950 text-white p-6 transition-transform z-40 flex flex-col ${side ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex justify-between items-center mb-4 shrink-0">
          <h1 className="text-xl font-black text-indigo-300 flex items-center gap-2"><School /> TEACHER</h1>
          <button onClick={() => setSide(false)} className="lg:hidden"><X /></button>
        </div>
        <div className="flex justify-between items-center mb-2 text-[10px] font-black uppercase text-indigo-400 shrink-0">
          <span>Classes</span>
          <button onClick={async () => { const n = prompt("Enter Class Name:"); if (!n) return; const { error } = await supabase.from('classes').insert({ name: n, school_id: school.id }); if (error) alert(error.message); else await init(); }}><Plus size={14} /></button>
        </div>
        <div className="space-y-1 mb-8 overflow-y-auto flex-1 border-b border-white/10 pb-4">
          {classList.map(c => (
            <div key={c.id} className="flex items-center justify-between group">
              <button onClick={() => loadClass(c.id)} className={`flex-1 text-left p-2 rounded-lg text-sm ${selectedClassId === c.id ? 'bg-indigo-600' : 'hover:bg-white/5'}`}>{c.name}</button>
              <button onClick={async () => { if (window.confirm("Delete Class?")) { await supabase.from('classes').delete().eq('id', c.id); await init(); } }} className="opacity-0 group-hover:opacity-100 p-2 text-red-400"><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
        {selectedClassId && (
          <div className="flex-1 overflow-y-auto">
            <div className="flex justify-between items-center mb-2 text-[10px] font-black uppercase text-indigo-400">
              <span><Users size={12} className="inline mr-1" /> Students</span>
              <button onClick={async () => { const n = prompt("Name:"); if (n) { const { error } = await supabase.from('students').insert([{ name: n, class_id: selectedClassId, school_id: school.id, admission_no: `ADM-${Math.floor(Math.random() * 9999)}` }]); if (error) alert(error.message); else await loadClass(selectedClassId); } }}><Plus size={14} /></button>
            </div>
            <div className="space-y-1 mb-6">
              {students.map(s => (
                <div key={s.id} className="flex items-center justify-between group">
                  <button onClick={() => selectStu(s)} className={`flex-1 text-left p-2 rounded-lg text-sm ${selectedStudent?.id === s.id ? 'bg-indigo-500' : 'hover:bg-white/5'}`}>{s.name}</button>
                  <button onClick={async () => { if (window.confirm("Delete Student?")) { await supabase.from('students').delete().eq('id', s.id); await loadClass(selectedClassId); } }} className="opacity-0 group-hover:opacity-100 p-2 text-red-400"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center mb-2 text-[10px] font-black uppercase text-indigo-400">
              <span><BookOpen size={12} className="inline mr-1" /> Subjects</span>
              <button onClick={async () => { const n = prompt("Subject Name:"); if (n) { const { error } = await supabase.from('subjects').insert([{ name: n, class_id: selectedClassId }]); if (error) alert(error.message); else await loadClass(selectedClassId); } }}><Plus size={14} /></button>
            </div>
            <div className="space-y-1">
              {subjects.map(sub => (
                <div key={sub.id} className="flex items-center justify-between group p-2 rounded-lg hover:bg-white/5 text-sm">
                  <span>{sub.name}</span>
                  <button onClick={async () => { if (window.confirm("Delete Subject?")) { await supabase.from('subjects').delete().eq('id', sub.id); await loadClass(selectedClassId); } }} className="opacity-0 group-hover:opacity-100 text-red-400"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Main content ── */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top bar */}
        <div className="p-6 bg-white border-b flex items-center gap-4">
          <button onClick={() => setSide(true)} className="lg:hidden"><Menu /></button>
          <div className="flex-1 text-indigo-900 font-bold uppercase tracking-widest text-sm">{school?.name || "Institution..."}</div>
          <button onClick={downloadWholeSchoolZip} disabled={isZipping} className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-tighter flex items-center gap-2">
            {isZipping ? <Loader2 className="animate-spin" size={14} /> : <Archive size={14} />}
            {isZipping ? 'Generating...' : 'Download ZIP'}
          </button>
          {ready && !saving && (
            <div className="flex gap-2">
              <button onClick={() => setPreview('mid')} className="bg-slate-100 px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-tighter">Mid Preview</button>
              <button onClick={() => setPreview('full')} className="bg-indigo-50 text-indigo-600 px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-tighter">Full Preview</button>
              {/* Save is hidden entirely when locked */}
              {!isLocked && (
                <button onClick={saveResults} className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold">Save</button>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          {term === 'term3' && (
            <div className="mb-5 rounded-xl bg-indigo-50 p-4">
              <label className="block font-bold text-indigo-950">Saved third-term results · All classes
                <select className="mt-2 w-full rounded-lg border p-3" disabled={saving || !archive.rows?.length}
                  value={browsing ? selectedStudent.id : ''}
                  onChange={e => {
                    const row = archive.rows.find(student => student.id === e.target.value);
                    if (row) { setTab('scores'); selectStu({...row, archiveView: true}); }
                  }}>
                  <option value="" disabled>{archive.error ? 'Could not load records' : !archive.rows ? 'Loading…' :
                    archive.rows.length ? 'Choose a saved record (' + archive.rows.length + ')' : 'No records returned'}</option>
                  {archive.rows?.map(row => <option key={row.id} value={row.id}>
                    {row.name} · {row.classes?.name} · {row.admission_no}
                  </option>)}
                </select>
              </label>
              {archive.error && <p role="alert">{archive.error}</p>}
              <button className="mt-2 text-sm underline" onClick={() => setRefresh(n => n + 1)}>Refresh list</button>
            </div>
          )}
          {selectedStudent && (!ready || saving) ? (
            <div role="status">{saving ? 'Saving…' : loaded?.error ?
              <button onClick={() => selectStu(selectedStudent)}>Could not load scores. {loaded.error} — Retry</button> : 'Loading scores…'}</div>
          ) : selectedStudent ? (
            <div className="max-w-4xl mx-auto space-y-8">

              <h2 className="font-bold">{selectedStudent.name} · {selectedStudent.classes?.name} · {selectedStudent.admission_no}</h2>
              {isLocked && (
                <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 text-amber-700 px-5 py-3 rounded-2xl">
                  <Lock size={15} className="shrink-0" />
                  <p className="text-xs font-black uppercase tracking-wider">{browsing ? 'Saved third-term report · Read only' : '2nd Term is read-only.'}</p>
                </div>
              )}

              <div className="flex gap-8 border-b">
                {['scores', 'traits'].map(t => (
                  <button key={t} onClick={() => setTab(t)} className={`pb-4 font-black uppercase text-xs tracking-widest ${tab === t ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-400'}`}>{t}</button>
                ))}
              </div>

              {/* ── Scores tab ── */}
              {tab === 'scores' && (
                <div className="bg-white p-8 rounded-3xl border shadow-sm">
                  {!currentResults.length && <p>No scores returned for {TERM_LABELS[term]} under this admission number. {term === 'term3' && 'Check the saved records above before entering scores.'}</p>}
                  {currentResults.filter(r => !displayedSubjects.some(sub => sub.id === r.subject_id)).map(r =>
                    <p key={r.subject_id}>{r.subjects?.name || r.subject_id} (previous subject, read only) • CA {r.scores?.ca} • Exam {r.scores?.exam} • Total {r.total}</p>)}
                  <table className="w-full text-left">
                    <thead className="text-[10px] font-black uppercase text-slate-400 border-b">
                      <tr><th className="pb-4">Subject</th><th className="pb-4">CA (40%)</th><th className="pb-4">Exam (60%)</th><th className="pb-4">Total</th></tr>
                    </thead>
                    <tbody>
                      {displayedSubjects.map(sub => (
                        <tr key={sub.id} className="border-b last:border-0">
                          <td className="py-5 font-bold text-slate-700">{sub.name}</td>
                          <td>
                            <input
                              type="number"
                              disabled={isLocked}
                              className={`w-24 border-2 rounded-xl p-2 outline-none transition ${isLocked ? 'bg-slate-50 text-slate-400 cursor-not-allowed border-slate-200' : 'focus:border-indigo-500'}`}
                              value={scores[sub.id]?.ca ?? ''}
                              onChange={(e) => { if (!isLocked) setScores({ ...scores, [sub.id]: { ...(scores[sub.id] || {}), ca: e.target.value } }); }}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              disabled={isLocked}
                              className={`w-24 border-2 rounded-xl p-2 outline-none transition ${isLocked ? 'bg-slate-50 text-slate-400 cursor-not-allowed border-slate-200' : 'focus:border-indigo-500'}`}
                              value={scores[sub.id]?.exam ?? ''}
                              onChange={(e) => { if (!isLocked) setScores({ ...scores, [sub.id]: { ...(scores[sub.id] || {}), exam: e.target.value } }); }}
                            />
                          </td>
                          <td className="font-black text-indigo-600">{(parseFloat(scores[sub.id]?.ca) || 0) + (parseFloat(scores[sub.id]?.exam) || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ── Traits tab ── */}
              {tab === 'traits' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { label: 'School Opened', key: 'total_days' },
                      { label: 'Times Present', key: 'present' },
                      { label: 'Times Absent',  key: 'absent'     },
                    ].map(({ label, key }) => (
                      <div key={key} className="bg-white p-4 rounded-2xl border flex flex-col">
                        <span className="text-[10px] font-black text-slate-400 uppercase mb-2">{label}</span>
                        <input
                          type="number"
                          disabled={isLocked}
                          className={`border-2 rounded-xl p-2 outline-none font-bold transition ${isLocked ? 'bg-slate-50 text-slate-400 cursor-not-allowed border-slate-200' : 'focus:border-indigo-500'}`}
                          value={commentData[key] || ''}
                          onChange={(e) => { if (!isLocked) setCommentData({ ...commentData, [key]: e.target.value }); }}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {BEHAVIORS.map(b => (
                      <div key={b} className="p-4 bg-white rounded-2xl border flex justify-between items-center">
                        <span className="text-xs font-black text-slate-500 uppercase">{b}</span>
                        <select
                          disabled={isLocked}
                          className={`border-2 rounded-xl p-1 font-bold outline-none transition ${isLocked ? 'bg-slate-50 text-slate-400 cursor-not-allowed border-slate-200' : 'focus:border-indigo-500'}`}
                          value={commentData.behaviors?.[b] || ''}
                          onChange={(e) => { if (!isLocked) setCommentData({ ...commentData, behaviors: { ...(commentData.behaviors || {}), [b]: e.target.value } }); }}
                        >
                          <option value="">-</option>
                          {RATINGS.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>

                  <textarea
                    disabled={isLocked}
                    className={`w-full p-6 border-2 rounded-3xl h-32 outline-none transition ${isLocked ? 'bg-slate-50 text-slate-400 cursor-not-allowed border-slate-200 resize-none' : 'focus:border-indigo-500'}`}
                    placeholder={isLocked ? 'Locked — switch to an active term to edit remarks' : 'Form Tutor Remark...'}
                    value={commentData.tutor_comment || ''}
                    onChange={(e) => { if (!isLocked) setCommentData({ ...commentData, tutor_comment: e.target.value }); }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-300">
              <CheckCircle size={80} className="mb-4 opacity-10" />
              <p className="font-black uppercase tracking-widest text-sm">Select a student</p>
            </div>
          )}
        </div>
      </div>

      {/* ── PDF Preview modal ── */}
      {ready && preview && (
        <div className="fixed inset-0 z-50 bg-slate-900/90 flex flex-col p-4 backdrop-blur-md">
          <div className="bg-white p-4 flex justify-between rounded-t-3xl border-b shadow-xl">
            <button onClick={() => setPreview(null)} className="text-red-500 font-black flex items-center gap-2"><X size={20} /> CLOSE</button>
            <PDFDownloadLink
              document={<ResultPDF school={school} student={selectedStudent} results={currentResults} comments={commentData} type={preview} termLabel={TERM_LABELS[term] || term} />}
              fileName={`${selectedStudent?.name}_${(TERM_LABELS[term] || term).replace(/\s+/g, '_').replace(/[/\\?%*:|"<>]/g, '-')}_Result.pdf`}
              className="bg-indigo-600 text-white px-8 py-3 rounded-2xl font-black uppercase text-xs"
            >Download</PDFDownloadLink>
          </div>
          <PDFViewer className="flex-1 rounded-b-3xl border-none">
            <ResultPDF school={school} student={selectedStudent} results={currentResults} comments={commentData} type={preview} termLabel={TERM_LABELS[term]} />
          </PDFViewer>
        </div>
      )}
    </div>
  );
};

// ==================== ADMIN DASHBOARD ====================
const AdminDashboard = () => {
  const { term } = useTerm();
  const [school, setSchool] = useState({});
  const [tab, setTab] = useState('review');
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [commentData, setCommentData] = useState({});
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const { data: schools } = await supabase.from('schools').select('*').limit(1);
    if (!schools || schools.length === 0) return;
    const s = schools[0];
    const { data: st } = await supabase.from('students').select('*, classes(name)').eq('school_id', s.id);
    if (request.current !== token) return;
    setStudents(st || []); setSchool(s || {});
  }, []);

  useEffect(() => { load(); }, [load]);

  const approve = async () => {
    await supabase.from('comments')
      .update({ submission_status: 'approved', principal_comment: commentData.principal_comment })
      .eq('student_id', selectedStudent.id)
      .eq('term', term);
    alert("Approved!"); setSelectedStudent(null); await load();
  };

  const onLogoUpload = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    setLoading(true);
    try {
      const path = `logo-${Date.now()}`;
      const { data, error } = await supabase.storage.from('school-logos').upload(path, file);
      if (error) throw error;
      const { data: { publicUrl } } = supabase.storage.from('school-logos').getPublicUrl(data.path);
      await supabase.from('schools').update({ logo_url: publicUrl }).eq('id', school.id);
      await load();
    } catch (e) { alert(e.message); }
    setLoading(false);
  };

  return (
    <div className="flex h-screen bg-slate-50">
      <div className="w-64 bg-slate-900 text-white p-6 flex flex-col shrink-0">
        <h1 className="text-xl font-black mb-10 flex items-center gap-2"><Shield className="text-indigo-400" /> ADMIN</h1>
        <button onClick={() => setTab('review')} className={`p-4 text-left rounded-2xl mb-2 flex items-center gap-3 font-bold ${tab === 'review' ? 'bg-indigo-600' : 'hover:bg-white/5'}`}><CheckCircle size={20} /> Approvals</button>
        <button onClick={() => setTab('setup')} className={`p-4 text-left rounded-2xl mb-2 flex items-center gap-3 font-bold ${tab === 'setup' ? 'bg-indigo-600' : 'hover:bg-white/5'}`}><School size={20} /> Profile</button>
      </div>
      <div className="flex-1 p-10 overflow-y-auto">
        {tab === 'setup' ? (
          <div className="max-w-2xl bg-white p-10 rounded-3xl border mx-auto">
            <h2 className="text-2xl font-black mb-6">School Profile</h2>
            <div className="space-y-4">
              <div className="flex items-center gap-6 p-4 bg-slate-50 rounded-2xl border-2 border-dashed">
                {school.logo_url ? <img src={school.logo_url} className="h-16 w-16 object-contain" alt="logo" /> : <School size={32} />}
                <label className="flex-1 cursor-pointer">
                  <span className="flex items-center gap-2 bg-white border p-3 rounded-xl font-black text-xs uppercase justify-center">{loading ? <Loader2 className="animate-spin" /> : <><Upload size={16} /> Logo</>}</span>
                  <input type="file" className="hidden" onChange={onLogoUpload} accept="image/*" />
                </label>
              </div>
              <input className="w-full border-2 p-3 rounded-xl" placeholder="School Name" value={school.name || ''} onChange={(e) => setSchool({ ...school, name: e.target.value })} />
              <button onClick={async () => { await supabase.from('schools').update(school).eq('id', school.id); alert("Updated!"); }} className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold">Save Changes</button>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border shadow-sm">
            <div className="p-6 border-b font-black text-slate-700">Pending Approvals — {TERM_LABELS[term]}</div>
            {students.map(s => (
              <div key={s.id} onClick={async () => {
                const { data: co } = await supabase.from('comments').select('*').eq('student_id', s.id).eq('term', term).maybeSingle();
                setSelectedStudent(s); setCommentData(co || {});
              }} className="p-6 border-b hover:bg-indigo-50 cursor-pointer flex justify-between items-center transition">
                <div><p className="font-bold">{s.name}</p><p className="text-[10px] uppercase text-slate-400">{s.classes?.name}</p></div>
                <span className="text-indigo-600 font-bold text-xs">Review →</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {selectedStudent && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-8 rounded-3xl w-full max-w-xl">
            <h3 className="text-xl font-black mb-4">Approval: {selectedStudent.name}</h3>
            <textarea className="w-full border-2 p-4 h-40 rounded-xl mb-6 outline-none focus:border-indigo-500" placeholder="Principal's remark..." value={commentData.principal_comment || ''} onChange={(e) => setCommentData({ ...commentData, principal_comment: e.target.value })} />
            <div className="flex gap-4">
              <button onClick={approve} className="flex-1 bg-indigo-600 text-white py-4 rounded-xl font-bold uppercase text-xs">Approve & Publish</button>
              <button onClick={() => setSelectedStudent(null)} className="px-6 font-bold text-slate-400 uppercase text-xs">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== CENTRAL ADMIN ====================
const CentralAdminDashboard = () => {
  const [users, setUsers] = useState([]);
  const [schools, setSchools] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const load = useCallback(async () => {
    const { data: p } = await supabase.from('profiles').select('*, schools(name)');
    const { data: s } = await supabase.from('schools').select('*');
    setUsers(p || []); setSchools(s || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const updateStaff = async (uid, updates) => {
    const { error } = await supabase.from('profiles').update(updates).eq('id', uid);
    if (error) alert(error.message); else { alert("Updated!"); load(); setSelectedUser(null); }
  };
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="flex justify-between items-center bg-slate-900 text-white p-6 rounded-2xl mb-8">
        <h1 className="text-2xl font-black flex items-center gap-3"><Shield className="text-indigo-400" /> GLOBAL CORE</h1>
      </div>
      <div className="bg-white rounded-2xl border overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b text-[10px] font-black uppercase"><tr><th className="p-4">User</th><th>School</th><th>Role</th><th>Action</th></tr></thead>
          <tbody>{users.map(u => (
            <tr key={u.id} className="border-b hover:bg-slate-50">
              <td className="p-4 font-bold">{u.full_name}</td>
              <td>{u.schools?.name || 'None'}</td>
              <td><span className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-[10px] font-bold uppercase">{u.role}</span></td>
              <td><button onClick={() => setSelectedUser(u)} className="p-2 text-indigo-600"><UserCog size={18} /></button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {selectedUser && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-8 rounded-3xl w-full max-sm">
            <h3 className="text-lg font-black mb-6 uppercase text-center">Manage Privileges</h3>
            <div className="space-y-4">
              <select className="w-full border-2 p-3 rounded-xl font-bold" defaultValue={selectedUser.role} onChange={(e) => updateStaff(selectedUser.id, { role: e.target.value })}><option value="teacher">Teacher</option><option value="admin">School Admin</option></select>
              <select className="w-full border-2 p-3 rounded-xl font-bold" defaultValue={selectedUser.school_id} onChange={(e) => updateStaff(selectedUser.id, { school_id: e.target.value })}><option value="">No School</option>{schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
              <button onClick={() => setSelectedUser(null)} className="w-full py-4 text-slate-400 font-bold uppercase text-xs">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== PARENT PORTAL ====================
const ParentPortal = () => {
  const [id, setId] = useState('');
  const [termChoice, setTermChoice] = useState('term1_2026_2027');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const lookup = async () => {
    setLoading(true);
    try {
      const { data: st } = await supabase
        .from('students')
        .select('*, schools(*), classes(name), results(*, subjects(*)), comments(*)')
        .eq('admission_no', id.trim())
        .maybeSingle().throwOnError();
      if (st) {
        const termComment = st.comments?.find(c => c.term === termChoice || (termChoice === 'term1_2026_2027' && c.term === 'term1'));
        const termResults = st.results?.filter(r => r.term === termChoice || (termChoice === 'term1_2026_2027' && r.term === 'term1'));
        if (termComment?.submission_status === 'approved') {
          if (!termResults?.length) return alert("No scores returned for this term.");
          setData({ ...st, results: termResults, comments: [termComment] });
        } else {
          alert("Result not approved or ID invalid.");
        }
      } else {
        alert("Student not found.");
      }
      } catch { alert("Could not retrieve the report. Please contact the school."); } finally { setLoading(false); }
  };

  if (data) return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col">
      <button onClick={() => setData(null)} className="p-6 bg-slate-900 text-white font-black flex items-center gap-3 text-xs uppercase">← Back</button>
      <PDFViewer className="flex-1 border-none">
        <ResultPDF school={data.schools} student={data} results={data.results} comments={data.comments[0]} type="full" termLabel={TERM_LABELS[termChoice] || termChoice} />
      </PDFViewer>
    </div>
  );

  return (
    <div className="min-h-screen bg-indigo-950 flex items-center justify-center p-4">
      <div className="bg-white p-12 rounded-[60px] max-w-lg w-full text-center">
        <GraduationCap size={70} className="mx-auto text-indigo-600 mb-6" />
        <h2 className="text-3xl font-black mb-10 text-slate-800 uppercase">Parent Portal</h2>
        <input className="w-full border-2 p-5 rounded-[30px] mb-4 text-center font-black" placeholder="ADM-XXXX" onChange={(e) => setId(e.target.value)} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-6">
          {Object.entries(TERM_LABELS).map(([key, label]) => (
            <button key={key} disabled={loading} onClick={() => setTermChoice(key)} className={`py-3 px-2 rounded-[20px] font-black text-xs uppercase transition ${termChoice === key ? 'bg-indigo-600 text-white shadow' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>{label}</button>
          ))}
        </div>
        <button disabled={loading} onClick={lookup} className="w-full bg-indigo-600 text-white py-6 rounded-[30px] font-black uppercase text-xs">
          {loading ? <Loader2 className="animate-spin mx-auto" /> : 'Access Transcript'}
        </button>
      </div>
    </div>
  );
};

// ==================== TERM SWITCHER BAR ====================
const TermSwitcher = ({ term, setTerm }) => (
  <div className="flex items-center gap-1 bg-white/10 rounded-xl p-1">
    {Object.entries(TERM_LABELS).map(([key, label]) => (
      <button
        key={key}
        onClick={() => setTerm(key)}
        className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase transition flex items-center gap-1.5 ${term === key ? 'bg-white text-indigo-700 shadow' : 'text-white/70 hover:text-white'}`}
      >
        {key === 'term2' && <Lock size={10} />}
        {label}
      </button>
    ))}
  </div>
);

// ==================== MAIN APP ====================
const App = () => {
  const [view, setView] = useState('teacher');
  const [term, setTerm] = useState('term1_2026_2027');

  // 💓 Supabase heartbeat — prevents free-tier auto-pause
  useSupabaseHeartbeat();

  return (
    <TermContext.Provider value={{ term, setTerm }}>
      <div className="min-h-screen flex flex-col">
        <nav className="bg-indigo-600 p-2 flex flex-wrap justify-center items-center gap-2">
          <button onClick={() => setView('teacher')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2 transition ${view === 'teacher' ? 'bg-white text-indigo-600 shadow-md' : 'text-white hover:bg-white/10'}`}><School size={14} /> Teacher</button>
          <button onClick={() => setView('admin')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2 transition ${view === 'admin' ? 'bg-white text-indigo-600 shadow-md' : 'text-white hover:bg-white/10'}`}><Shield size={14} /> Admin</button>
          <button onClick={() => setView('central')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2 transition ${view === 'central' ? 'bg-white text-indigo-600 shadow-md' : 'text-white hover:bg-white/10'}`}><LayoutDashboard size={14} /> Global</button>
          <button onClick={() => setView('parent')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2 transition ${view === 'parent' ? 'bg-white text-indigo-600 shadow-md' : 'text-white hover:bg-white/10'}`}><Search size={14} /> Parent Gateway</button>
          {view !== 'parent' && <TermSwitcher term={term} setTerm={setTerm} />}
        </nav>
        <main className="flex-1">
          {view === 'teacher' && <TeacherDashboard />}
          {view === 'admin' && <AdminDashboard />}
          {view === 'central' && <CentralAdminDashboard />}
          {view === 'parent' && <ParentPortal />}
        </main>
      </div>
    </TermContext.Provider>
  );
};

export default App;
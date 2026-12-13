import React, { useState, useEffect, useMemo } from 'react';
import { 
  Routes, 
  Route, 
  Navigate, 
  useNavigate, 
  useLocation, 
  useParams
} from 'react-router-dom';
import { Header } from './components/common/Header';
import { AdminSidebar } from './components/admin/AdminSidebar';
import { LoginScreen } from './components/auth/LoginScreen';
import { ExamContainer } from './components/candidate/ExamContainer';
import { DISCExamView } from './components/candidate/DISCExamView';
import { KnowledgeExamView } from './components/candidate/KnowledgeExamView';
import { CompetencyExamView } from './components/candidate/CompetencyExamView';
import { AdminDashboard, MainAdminTab } from './components/admin/AdminDashboard';
import { ArchitectureViewer } from './components/architecture/ArchitectureViewer';
import { ProcesosInvitadosView, StartExamPayload } from './components/candidate/ProcesosInvitadosView';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { NotificationsPanel } from './components/admin/NotificationsPanel';
import { CandidateDataService } from './services/candidateDataService';
import { AuthStorage } from './services/authStorage';
import { Candidate, AuthSession } from './types';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ProcessModuleFilter } from './components/admin/EvaluarProcessListView';

// Mapeo seguro y bidireccional de Pestañas Administrativas a URLs amigables
const TAB_TO_PATH: Record<MainAdminTab, string> = {
  PROCESOS: 'procesos',
  ANALITICA: 'analitica',
  PERFILES: 'perfiles',
  TALENT_POOL: 'talent-pool',
  DESARROLLO: 'desarrollo',
  POTENCIAL: 'potencial',
  POSTULANTES: 'postulantes',
  VIRALIZACION: 'viralizacion',
  TRUST: 'trust',
  SEGURIDAD: 'seguridad',
  INFORMES: 'informes',
  CONTRATADOS: 'contratados',
  NO_DESEADOS: 'no-deseados',
  USUARIOS: 'usuarios'
};

const PATH_TO_TAB: Record<string, MainAdminTab> = {
  'procesos': 'PROCESOS',
  'analitica': 'ANALITICA',
  'perfiles': 'PERFILES',
  'talent-pool': 'TALENT_POOL',
  'desarrollo': 'DESARROLLO',
  'potencial': 'POTENCIAL',
  'postulantes': 'POSTULANTES',
  'viralizacion': 'VIRALIZACION',
  'trust': 'TRUST',
  'seguridad': 'SEGURIDAD',
  'informes': 'INFORMES',
  'contratados': 'CONTRATADOS',
  'no-deseados': 'NO_DESEADOS',
  'usuarios': 'USUARIOS'
};

interface AdminViewProps {
  session: AuthSession;
  candidates: Candidate[];
  selectedCandidateId: string;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onSelectCandidate: (id: string) => void;
  onLogout: () => void;
  onUpdateCandidate: (c: Candidate) => void;
  onAddCandidates: (c: Candidate[]) => Promise<void>;
  onDeleteCandidate: (candidateId: string) => Promise<boolean>;
  onSwitchToCandidateView: (id?: string) => void;
}

const RECLUTADOR_ALLOWED_TABS: MainAdminTab[] = ['PROCESOS', 'ANALITICA', 'INFORMES', 'POSTULANTES'];

// Componente de Vista Administrativa con Barra Lateral Izquierda (Evaluar v4.1.2)
function AdminView({
  session,
  candidates,
  selectedCandidateId,
  isDarkMode,
  onToggleDarkMode,
  onSelectCandidate,
  onLogout,
  onUpdateCandidate,
  onAddCandidates,
  onDeleteCandidate,
  onSwitchToCandidateView
}: AdminViewProps) {
  const { tab, processId } = useParams<{ tab?: string; processId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const isReclutador = session.role === 'RECLUTADOR' || session.role === 'RECRUITER';

  // Obtener pestaña activa a partir de la URL
  const rawActiveTab: MainAdminTab = (tab && PATH_TO_TAB[tab.toLowerCase()]) || 'PROCESOS';
  const activeTab: MainAdminTab = isReclutador && !RECLUTADOR_ALLOWED_TABS.includes(rawActiveTab)
    ? 'PROCESOS'
    : rawActiveTab;

  // Redirigir si un usuario Reclutador intenta ingresar por URL a una sección restringida
  useEffect(() => {
    if (isReclutador && !RECLUTADOR_ALLOWED_TABS.includes(rawActiveTab)) {
      navigate('/admin/procesos', { replace: true });
    }
  }, [isReclutador, rawActiveTab, navigate]);

  const searchParams = new URLSearchParams(location.search);
  const rawModulo = searchParams.get('modulo')?.toUpperCase();
  const moduloQuery: ProcessModuleFilter | null = 
    rawModulo && ['TODOS', 'VIRALIZACION', 'MODULO_EVALUACION', 'TRUST', 'SEGURIDAD'].includes(rawModulo)
      ? (rawModulo as ProcessModuleFilter)
      : null;

  const [activeModuleFilter, setActiveModuleFilter] = useState<ProcessModuleFilter>(
    moduloQuery ||
    (activeTab === 'VIRALIZACION' ? 'VIRALIZACION' :
     activeTab === 'TRUST' ? 'TRUST' :
     activeTab === 'SEGURIDAD' ? 'SEGURIDAD' : 'TODOS')
  );

  // Estado del panel de notificaciones
  const [notifPanelOpen, setNotifPanelOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    if (moduloQuery) {
      setActiveModuleFilter(moduloQuery);
    } else if (activeTab === 'VIRALIZACION') {
      setActiveModuleFilter('VIRALIZACION');
    } else if (activeTab === 'TRUST') {
      setActiveModuleFilter('TRUST');
    } else if (activeTab === 'SEGURIDAD') {
      setActiveModuleFilter('SEGURIDAD');
    } else if (activeTab === 'PROCESOS' && !rawModulo) {
      setActiveModuleFilter('TODOS');
    }
  }, [moduloQuery, activeTab, rawModulo]);

  const [profileResetTrigger, setProfileResetTrigger] = useState(0);
  const [processResetTrigger, setProcessResetTrigger] = useState(0);

  const handleTabChange = (newTab: MainAdminTab) => {
    if (isReclutador && !RECLUTADOR_ALLOWED_TABS.includes(newTab)) {
      navigate('/admin/procesos');
      return;
    }
    if (newTab === 'PERFILES') {
      setProfileResetTrigger(prev => prev + 1);
    }
    if (newTab === 'PROCESOS') {
      setProcessResetTrigger(prev => prev + 1);
    }
    const pathSuffix = TAB_TO_PATH[newTab] || 'procesos';
    navigate(`/admin/${pathSuffix}`);
  };

  const handleSelectModuleFilter = (filter: ProcessModuleFilter) => {
    setActiveModuleFilter(filter);
    if (filter === 'TODOS') {
      navigate('/admin/procesos');
    } else {
      navigate(`/admin/procesos?modulo=${filter.toLowerCase()}`);
    }
  };

  const handleSelectProcess = (id: string | null) => {
    if (id) {
      navigate(`/admin/procesos/${id}`);
    } else {
      setProcessResetTrigger(prev => prev + 1);
      navigate('/admin/procesos');
    }
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-page)] text-[var(--text-primary)] font-sans antialiased selection:bg-[#1F2A5E] selection:text-white transition-colors">
      {/* SIDEBAR LATERAL IZQUIERDO OFICIAL */}
      <AdminSidebar
        activeTab={activeTab}
        onSelectTab={handleTabChange}
        activeModuleFilter={activeModuleFilter}
        onSelectModuleFilter={handleSelectModuleFilter}
        session={session}
        isDarkMode={isDarkMode}
        onToggleDarkMode={onToggleDarkMode}
        onLogout={onLogout}
        onOpenArchitecture={() => navigate('/arquitectura')}
        onOpenCandidateView={() => navigate('/examen')}
        onResetProcessDetail={() => {
          handleSelectProcess(null);
          setProcessResetTrigger(prev => prev + 1);
        }}
        onOpenNotifications={() => setNotifPanelOpen(true)}
        unreadNotifications={unreadNotifications}
      />

      {/* ÁREA CENTRAL DE CONTENIDO */}
      <div className="relative flex-1 flex flex-col min-w-0 h-screen overflow-y-auto">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1560px] w-full mx-auto focus:outline-hidden">
          <AdminDashboard
            candidates={candidates}
            onUpdateCandidate={onUpdateCandidate}
            onAddCandidates={onAddCandidates}
            onDeleteCandidate={onDeleteCandidate}
            onSwitchToCandidateView={onSwitchToCandidateView}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            activeProcessId={processId}
            onSelectProcess={handleSelectProcess}
            activeModuleFilter={activeModuleFilter}
            onSelectModuleFilter={handleSelectModuleFilter}
            session={session}
            resetProfilesTrigger={profileResetTrigger}
            resetProcessesTrigger={processResetTrigger}
          />
        </main>
      </div>

      {/* PANEL DE NOTIFICACIONES (drawer deslizante) */}
      {!isReclutador && (
        <NotificationsPanel
          isOpen={notifPanelOpen}
          onClose={() => setNotifPanelOpen(false)}
          onUnreadCountChange={setUnreadNotifications}
        />
      )}
    </div>
  );
}


// Componente estable de Examen de Postulante
interface CandidateExamViewProps {
  session: AuthSession;
  candidates: Candidate[];
  candidate: Candidate;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onUpdateCandidate: (c: Candidate) => void;
  onLogout: () => void;
}

function CandidateExamView({
  session,
  candidates,
  candidate,
  isDarkMode,
  onToggleDarkMode,
  onUpdateCandidate,
  onLogout
}: CandidateExamViewProps) {
  const navigate = useNavigate();
  const isCandidate = session?.role === 'CANDIDATE';

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] font-sans antialiased selection:bg-[#1F2A5E] selection:text-white transition-colors">
      <Header
        authSession={session}
        currentView="CANDIDATE"
        onViewChange={() => {
          if (!isCandidate) navigate('/admin/procesos');
        }}
        isDarkMode={isDarkMode}
        onToggleDarkMode={onToggleDarkMode}
        candidates={candidates}
        selectedCandidateId={candidate.id}
        onSelectCandidate={() => {}}
        onLogout={onLogout}
      />

      <main className="focus:outline-hidden">
        <ExamContainer
          key={candidate.id}
          candidate={candidate}
          isCandidate={isCandidate}
          onLogout={onLogout}
          onViewProcesses={isCandidate ? () => navigate('/procesos-invitados') : undefined}
          onCandidateUpdated={onUpdateCandidate}
          onSwitchToAdmin={() => {
            if (isCandidate) {
              onLogout();
            } else {
              navigate('/admin/procesos');
            }
          }}
        />
      </main>
    </div>
  );
}

// Componente estable de Procesos Invitados
interface ProcesosInvitadosViewWrapperProps {
  session: AuthSession;
  candidates: Candidate[];
  candidate: Candidate;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
}

function ProcesosInvitadosViewWrapper({
  session,
  candidates,
  candidate,
  isDarkMode,
  onToggleDarkMode,
  onLogout
}: ProcesosInvitadosViewWrapperProps) {
  const navigate = useNavigate();
  const [activeExam, setActiveExam] = useState<StartExamPayload | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // 1. Si la prueba activa es DISC
  if (activeExam?.type === 'DISC') {
    return (
      <DISCExamView
        processName={candidate.position || 'Evaluación DISC'}
        candidateId={activeExam.candidateId || candidate.id}
        processId={activeExam.testId}
        email={candidate.email}
        onComplete={(_answers) => {
          setRefreshKey(k => k + 1);
          setActiveExam(null);
          navigate('/procesos-invitados');
        }}
        onExit={() => setActiveExam(null)}
      />
    );
  }

  // 2. Si la prueba activa es un cuestionario de Conocimientos
  if (activeExam?.type === 'KNOWLEDGE') {
    return (
      <KnowledgeExamView
        topicName={activeExam.topicName || 'Planificación estratégica'}
        difficulty={activeExam.difficulty || 'Media'}
        questionCount={activeExam.questionCount || 20}
        questionsLow={activeExam.questionsLow}
        questionsMed={activeExam.questionsMed}
        questionsHigh={activeExam.questionsHigh}
        candidateId={activeExam.candidateId || candidate.id}
        processId={activeExam.testId}
        email={candidate.email}
        onComplete={(_score, _max, _correct) => {
          setRefreshKey(k => k + 1);
          setActiveExam(null);
          navigate('/procesos-invitados');
        }}
      />
    );
  }

  // 3. Si la prueba activa es Competencias
  if (activeExam?.type === 'COMPETENCIAS') {
    return (
      <CompetencyExamView
        competencyName={activeExam.topicName || 'Orientación al Cliente'}
        candidateId={activeExam.candidateId || candidate.id}
        processId={activeExam.testId}
        email={candidate.email}
        onComplete={(_score, _level) => {
          setRefreshKey(k => k + 1);
          setActiveExam(null);
          navigate('/procesos-invitados');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] font-sans antialiased selection:bg-[#1F2A5E] selection:text-white transition-colors">
      <Header
        authSession={session}
        currentView="CANDIDATE"
        onViewChange={() => {}}
        isDarkMode={isDarkMode}
        onToggleDarkMode={onToggleDarkMode}
        candidates={candidates}
        selectedCandidateId={candidate.id}
        onSelectCandidate={() => {}}
        onLogout={onLogout}
      />

      <main className="focus:outline-hidden">
        <ProcesosInvitadosView
          key={refreshKey}
          candidate={candidate}
          onStartExam={(payload) => {
            setActiveExam(payload);
          }}
        />
      </main>
    </div>
  );
}

// Componente estable de Arquitectura Técnica
interface ArchitectureViewWrapperProps {
  session: AuthSession;
  candidates: Candidate[];
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
}

function ArchitectureViewWrapper({
  session,
  candidates,
  isDarkMode,
  onToggleDarkMode,
  onLogout
}: ArchitectureViewWrapperProps) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] font-sans antialiased selection:bg-[#1F2A5E] selection:text-white transition-colors">
      <Header
        authSession={session}
        currentView="ARCHITECTURE"
        onViewChange={(view) => {
          if (view === 'ADMIN') navigate('/admin/procesos');
          else if (view === 'CANDIDATE') navigate('/examen');
        }}
        isDarkMode={isDarkMode}
        onToggleDarkMode={onToggleDarkMode}
        candidates={candidates}
        selectedCandidateId=""
        onSelectCandidate={() => {}}
        onLogout={onLogout}
      />

      <main className="focus:outline-hidden">
        <ArchitectureViewer />
      </main>
    </div>
  );
}

export default function App() {
  // Inicialización de sesión desde almacenamiento de sesión seguro (anti-tampering)
  const [session, setSession] = useState<AuthSession | null>(() => AuthStorage.getSession());
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);

  const navigate = useNavigate();
  const location = useLocation();

  // 1. Cargar candidatos en tiempo real desde Supabase
  useEffect(() => {
    async function loadFromDb() {
      try {
        const dbCandidates = await CandidateDataService.getCandidates();
        if (dbCandidates && dbCandidates.length > 0) {
          setCandidates(dbCandidates);
          if (!selectedCandidateId && dbCandidates[0]) {
            setSelectedCandidateId(dbCandidates[0].id);
          }
        }
      } catch (err) {
        console.warn('[App] Error al conectar con Supabase:', err);
      }
    }
    loadFromDb();
  }, []);

  // 2. Control de modo oscuro
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // 3. Manejo de Inicio de Sesión exitoso con redirección limpia (replace)
  const handleLoginSuccess = async (newSession: AuthSession) => {
    AuthStorage.saveSession(newSession);
    setSession(newSession);

    if (newSession.role === 'CANDIDATE') {
      if (newSession.candidateId) {
        setSelectedCandidateId(newSession.candidateId);
      }
      const searchTarget = newSession.candidateId || newSession.dni || newSession.email;
      const existing = candidates.find(c => 
        (newSession.candidateId && c.id === newSession.candidateId) ||
        (newSession.dni && c.dni === newSession.dni) ||
        (newSession.email && c.email.toLowerCase() === newSession.email.toLowerCase())
      );
      if (!existing && searchTarget) {
        const fresh = await CandidateDataService.findCandidateByIdentifier(searchTarget);
        if (fresh) {
          setCandidates(prev => [fresh, ...prev.filter(c => c.id !== fresh.id)]);
        }
      }
      navigate('/procesos-invitados', { replace: true });
    } else {
      const destination = location.state?.from?.pathname || '/admin/procesos';
      navigate(destination, { replace: true });
    }
  };

  // 4. Manejo de Cierre de Sesión seguro
  const handleLogout = () => {
    const isCandidate = session?.role === 'CANDIDATE';
    const emailParam = session?.email ? `&email=${encodeURIComponent(session.email)}` : '';
    const dniParam = session?.dni ? `&dni=${encodeURIComponent(session.dni)}` : '';
    AuthStorage.clearSession();
    setSession(null);
    if (isCandidate) {
      navigate(`/login?portal=candidate${emailParam}${dniParam}`, { replace: true });
    } else {
      navigate('/login', { replace: true });
    }
  };

  // Candidato activo para la prueba
  const currentCandidate = useMemo(() => {
    if (session?.role === 'CANDIDATE') {
      const match = candidates.find(c => 
        (session.candidateId && c.id === session.candidateId) ||
        (session.dni && c.dni === session.dni) ||
        (session.email && c.email && c.email.toLowerCase() === session.email.toLowerCase()) ||
        (session.fullName && c.fullName && c.fullName.toLowerCase() === session.fullName.toLowerCase())
      );
      if (match) {
        return {
          ...match,
          fullName: session.fullName || match.fullName,
          dni: session.dni || match.dni,
          email: session.email || match.email
        };
      }
      // NUNCA hacer fallback a candidates[0] para una sesión de tipo CANDIDATE
      return null;
    }
    return candidates.find(c => c.id === selectedCandidateId) || candidates[0] || null;
  }, [session, candidates, selectedCandidateId]);

  const handleUpdateCandidate = (updated: Candidate) => {
    setCandidates(prev => prev.map(c => c.id === updated.id ? updated : c));
    CandidateDataService.updateCandidate(updated);
  };

  const handleDeleteCandidate = async (candidateId: string): Promise<boolean> => {
    const ok = await CandidateDataService.deleteCandidate(candidateId);
    if (ok) {
      setCandidates(prev => prev.filter(c => c.id !== candidateId));
      if (selectedCandidateId === candidateId) {
        setSelectedCandidateId('');
      }
    }
    return ok;
  };

  const handleAddCandidates = async (newCandidates: Candidate[]) => {
    try {
      const saved = await CandidateDataService.createCandidatesBatch(newCandidates);
      if (saved && saved.length > 0) {
        setCandidates(prev => [...saved, ...prev.filter(p => !saved.some(s => s.id === p.id || s.dni === p.dni))]);
      } else {
        setCandidates(prev => [...newCandidates, ...prev]);
      }
    } catch {
      setCandidates(prev => [...newCandidates, ...prev]);
    }
  };

  const handleSelectCandidate = (candidateId: string) => {
    setSelectedCandidateId(candidateId);
  };

  const handleSwitchToCandidateView = async (candidateId?: string) => {
    if (candidateId) {
      setSelectedCandidateId(candidateId);
      const existing = candidates.find(c => c.id === candidateId);
      if (!existing) {
        const fresh = await CandidateDataService.findCandidateByIdentifier(candidateId);
        if (fresh) {
          setCandidates(prev => [fresh, ...prev.filter(c => c.id !== fresh.id)]);
        }
      }
    }
    navigate('/examen');
  };

  const candidateForRoute: Candidate = currentCandidate ? {
    ...currentCandidate,
    fullName: (session?.role === 'CANDIDATE' && session?.fullName) ? session.fullName : currentCandidate.fullName,
    dni: (session?.role === 'CANDIDATE' && session?.dni) ? session.dni : currentCandidate.dni,
    email: (session?.role === 'CANDIDATE' && session?.email) ? session.email : currentCandidate.email
  } : {
    id: session?.candidateId || session?.userId || 'cand-fallback',
    fullName: session?.fullName || 'Postulante en Evaluación',
    email: session?.email || '',
    dni: session?.dni || '',
    phone: '',
    position: session?.position || 'Postulante en Evaluación',
    invitationCode: `GEA-${session?.dni || session?.userId.slice(-6) || '2026'}`,
    invitedAt: new Date().toISOString(),
    status: 'IN_PROGRESS',
    currentStage: 'STAGE_1_PSYCHO',
    totalDurationSeconds: 0,
    scores: { overall: 0, stage1Psycho: 0, stage2Emotional: 0, stage3WorkCases: 0, percentile: 0 },
    auditEventCount: 0,
    criticalFlags: 0,
    isConsentSigned: false
  };

  return (
    <ErrorBoundary>
      <Routes>
      {/* 1. Ruta de Inicio de Sesión (/login) */}
      <Route
        path="/login"
        element={
          session ? (
            <Navigate 
              to={session.role === 'CANDIDATE' ? '/procesos-invitados' : '/admin/procesos'} 
              replace 
            />
          ) : (
            <LoginScreen
              candidates={candidates}
              onLoginSuccess={handleLoginSuccess}
              isDarkMode={isDarkMode}
              onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
            />
          )
        }
      />

      {/* 2. Redirección base de /admin hacia /admin/procesos */}
      <Route 
        path="/admin" 
        element={
          <ProtectedRoute session={session} allowedRoles={['SUPER_ADMIN', 'ADMIN', 'ANALISTA_RECLT', 'RECLUTADOR', 'RECRUITER']}>
            <Navigate to="/admin/procesos" replace />
          </ProtectedRoute>
        } 
      />

      {/* 3. Apartados Administrativos con URLs independientes (/admin/:tab y /admin/:tab/:processId) */}
      <Route
        path="/admin/:tab/:processId?"
        element={
          <ProtectedRoute session={session} allowedRoles={['SUPER_ADMIN', 'ADMIN', 'ANALISTA_RECLT', 'RECLUTADOR', 'RECRUITER']}>
            <AdminView
              session={session!}
              candidates={candidates}
              selectedCandidateId={selectedCandidateId}
              isDarkMode={isDarkMode}
              onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
              onSelectCandidate={handleSelectCandidate}
              onLogout={handleLogout}
              onUpdateCandidate={handleUpdateCandidate}
              onAddCandidates={handleAddCandidates}
              onDeleteCandidate={handleDeleteCandidate}
              onSwitchToCandidateView={handleSwitchToCandidateView}
            />
          </ProtectedRoute>
        }
      />

      {/* 4. Ruta Oficial de Procesos Invitados (/procesos-invitados) */}
      <Route
        path="/procesos-invitados"
        element={
          <ProtectedRoute session={session} allowedRoles={['CANDIDATE', 'SUPER_ADMIN', 'ADMIN']}>
            <ProcesosInvitadosViewWrapper
              session={session!}
              candidates={candidates}
              candidate={candidateForRoute}
              isDarkMode={isDarkMode}
              onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
              onLogout={handleLogout}
            />
          </ProtectedRoute>
        }
      />

      {/* 5. Ruta Oficial de Examen (/examen) */}
      <Route
        path="/examen"
        element={
          <ProtectedRoute session={session} allowedRoles={['CANDIDATE', 'SUPER_ADMIN', 'ADMIN']}>
            <CandidateExamView
              session={session!}
              candidates={candidates}
              candidate={candidateForRoute}
              isDarkMode={isDarkMode}
              onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
              onUpdateCandidate={handleUpdateCandidate}
              onLogout={handleLogout}
            />
          </ProtectedRoute>
        }
      />

      {/* 6. Ruta Técnica de Arquitectura (/arquitectura) */}
      <Route
        path="/arquitectura"
        element={
          <ProtectedRoute session={session} allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
            <ArchitectureViewWrapper
              session={session!}
              candidates={candidates}
              isDarkMode={isDarkMode}
              onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
              onLogout={handleLogout}
            />
          </ProtectedRoute>
        }
      />

      {/* 7. Redirección Inteligente de la Raíz (/) */}
      <Route
        path="/"
        element={
          session ? (
            <Navigate 
              to={session.role === 'CANDIDATE' ? '/procesos-invitados' : '/admin/procesos'} 
              replace 
            />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      {/* 7. Comodín de Seguridad para URLs No Reconocidas (*) */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </ErrorBoundary>
  );
}

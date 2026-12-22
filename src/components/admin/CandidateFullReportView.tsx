import React, { useState, useEffect, useMemo } from 'react';
import { EvaluacionesService } from '../../services/evaluacionesService';
import { supabase } from '../../services/supabaseClient';
import { Candidate, EvaluationTest } from '../../types';
import { AuthStorage } from '../../services/authStorage';
import { ExportReportModal } from './ExportReportModal';
import { 
  ArrowLeft, 
  Plus, 
  MessageCircle, 
  Sparkles, 
  MoreVertical, 
  Calendar, 
  X, 
  ArrowRight, 
  GraduationCap, 
  ChevronDown, 
  ChevronUp, 
  HelpCircle, 
  Send,
  UserCheck,
  Check,
  Smile,
  Target,
  FileDown,
  ArrowLeftRight,
  Shield,
  ShieldCheck,
  UserX,
  LayoutKanban,
  Building,
  RotateCw,
  BookOpen,
  CheckCircle2,
  XCircle,
  FileText,
  Award,
  Percent,
  AlertTriangle,
  History,
  Activity
} from 'lucide-react';

interface CandidateFullReportViewProps {
  candidate: Candidate;
  process?: EvaluationTest;
  allProcesses?: EvaluationTest[];
  onBack: () => void;
  onHireCandidate?: (candidateId: string) => void;
  onNavigateToTab?: (tab: 'COMPARADOR' | 'TABLERO' | 'NO_DESEADOS') => void;
  onMoveToNoDeseados?: (candidateId: string) => void;
  onInviteToProcess?: (candidateId: string, targetProcessId: string) => void;
}

export const CandidateFullReportView: React.FC<CandidateFullReportViewProps> = ({
  candidate,
  process,
  allProcesses = [],
  onBack,
  onHireCandidate,
  onNavigateToTab,
  onMoveToNoDeseados,
  onInviteToProcess
}) => {
  const [activeMainTab, setActiveMainTab] = useState<'CONOCIMIENTOS' | 'DISC' | 'COMPETENCIAS' | 'HISTORIAL'>('CONOCIMIENTOS');
  const [activeDiscSubTab, setActiveDiscSubTab] = useState<'ARQUETIPO' | 'PERFIL_DISC'>('ARQUETIPO');
  const [candidateMenuOpen, setCandidateMenuOpen] = useState<boolean>(false);
  const [showProfileComparisonDrawer, setShowProfileComparisonDrawer] = useState<boolean>(false);
  const [showCommentsDrawer, setShowCommentsDrawer] = useState<boolean>(false);
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);
  const [showInviteOtherProcessModal, setShowInviteOtherProcessModal] = useState<boolean>(false);
  const [showTrustModal, setShowTrustModal] = useState<boolean>(false);
  const [showSaferModal, setShowSaferModal] = useState<boolean>(false);
  const [showNoDeseadosModal, setShowNoDeseadosModal] = useState<boolean>(false);
  const [noDeseadosReason, setNoDeseadosReason] = useState<string>('Perfil no ajustado al arquetipo requerido');
  const [inviteViaEmail, setInviteViaEmail] = useState<boolean>(true);
  const [inviteViaWhatsApp, setInviteViaWhatsApp] = useState<boolean>(true);
  const [selectedTargetProcessId, setSelectedTargetProcessId] = useState<string>('');
  const [openAccordions, setOpenAccordions] = useState<Set<number>>(new Set([0, 1])); // Primero y segundo abiertos por defecto
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // ── Resultados de evaluaciones reales ──
  const [knowledgeResults, setKnowledgeResults] = useState<any[]>([]);
  const [discResult, setDiscResult] = useState<any | null>(null);
  const [competencyResults, setCompetencyResults] = useState<any[]>([]);
  const [historyCompetencies, setHistoryCompetencies] = useState<any[]>([]);
  const [historyKnowledge, setHistoryKnowledge] = useState<any[]>([]);
  const [historyDisc, setHistoryDisc] = useState<any[]>([]);
  const [activeProfileCompetencies, setActiveProfileCompetencies] = useState<string[]>([]);
  const [minApprovalScore, setMinApprovalScore] = useState<number>(() => {
    const pMin = (process as any)?.competenciesMinApprovalScore ?? (process as any)?.competencias?._metadata?.competenciesMinApprovalScore;
    return pMin != null && !isNaN(Number(pMin)) ? Number(pMin) : 70;
  });
  const [knowledgeMinApprovalScore, setKnowledgeMinApprovalScore] = useState<number>(() => {
    const kMin = (process as any)?.knowledgeMinApprovalScore ?? (process as any)?.competencias?._metadata?.knowledgeMinApprovalScore;
    return kMin != null && !isNaN(Number(kMin)) ? Number(kMin) : 70;
  });
  const [loadingResults, setLoadingResults] = useState<boolean>(true);
  const [expandedExamIndex, setExpandedExamIndex] = useState<number | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchResults = async () => {
      setLoadingResults(true);
      try {
        const procId = process?.id || candidate.testId;

        const [kList, dRes, cList, kHist, dHist, cHist] = await Promise.all([
          EvaluacionesService.obtenerResultadosConocimientos(candidate.id, procId, candidate.email),
          EvaluacionesService.obtenerResultadoDISC(candidate.id, procId, candidate.email),
          EvaluacionesService.obtenerResultadosCompetencias(candidate.id, procId, candidate.email),
          EvaluacionesService.obtenerHistorialConocimientos(candidate.id, procId, candidate.email),
          EvaluacionesService.obtenerHistorialDISC(candidate.id, procId, candidate.email),
          EvaluacionesService.obtenerHistorialCompetencias(candidate.id, procId, candidate.email)
        ]);

        // Cargar competencias activas correspondientes al perfil usado en el proceso
        let loadedComps: string[] = [];
        let loadedMinScore = 70;
        let loadedKnowledgeMinScore = 70;

        if (procId) {
          try {
            const { data: procRow } = await supabase
              .from('procesos_evaluacion')
              .select('*, perfiles_puesto(*)')
              .eq('id', procId)
              .maybeSingle();

            if (procRow) {
              const perfil = procRow.perfiles_puesto;
              const meta = perfil?.competencias?._metadata || {};
              const metaMin = meta.competenciesMinApprovalScore ?? meta.competenciesApprovalPercentage ?? (procRow as any)?.competencias_min_score;
              if (metaMin != null && !isNaN(Number(metaMin))) {
                loadedMinScore = Number(metaMin);
              }
              const metaKMin = meta.knowledgeMinApprovalScore ?? meta.knowledgeApprovalPercentage ?? (procRow as any)?.conocimientos_min_score;
              if (metaKMin != null && !isNaN(Number(metaKMin))) {
                loadedKnowledgeMinScore = Number(metaKMin);
              }
              if (Array.isArray(meta.selectedList) && meta.selectedList.length > 0) {
                loadedComps = meta.selectedList;
              } else if (perfil?.competencias && typeof perfil.competencias === 'object') {
                loadedComps = Object.keys(perfil.competencias).filter(k => !k.startsWith('_'));
              }
              if (loadedComps.length === 0 && Array.isArray(procRow.competencias_seleccionadas)) {
                loadedComps = procRow.competencias_seleccionadas;
              }
            }
          } catch (errP) {
            console.warn('[CandidateFullReportView] Error consultando perfil de proceso:', errP);
          }
        }

        if (loadedComps.length === 0 && process?.selectedCompetencies && process.selectedCompetencies.length > 0) {
          loadedComps = process.selectedCompetencies;
        }

        if (process?.competenciesMinApprovalScore != null && !isNaN(Number(process.competenciesMinApprovalScore))) {
          loadedMinScore = Number(process.competenciesMinApprovalScore);
        }
        if ((process as any)?.knowledgeMinApprovalScore != null && !isNaN(Number((process as any).knowledgeMinApprovalScore))) {
          loadedKnowledgeMinScore = Number((process as any).knowledgeMinApprovalScore);
        }

        if (loadedComps.length === 0) {
          loadedComps = ['Orientación al Cliente', 'Integridad', 'Temple y Serenidad'];
        }

        if (isMounted) {
          setKnowledgeResults(kList || []);
          setDiscResult(dRes || null);
          setCompetencyResults(cList || []);
          setHistoryKnowledge(kHist || []);
          setHistoryDisc(dHist || []);
          setHistoryCompetencies(cHist || []);
          setActiveProfileCompetencies(loadedComps);
          setMinApprovalScore(loadedMinScore);
          setKnowledgeMinApprovalScore(loadedKnowledgeMinScore);

          if (kList && kList.length > 0) {
            setActiveMainTab('CONOCIMIENTOS');
          } else if (dRes) {
            setActiveMainTab('DISC');
          } else if (cList && cList.length > 0) {
            setActiveMainTab('COMPETENCIAS');
          } else if (cHist && cHist.length > 0) {
            setActiveMainTab('COMPETENCIAS');
          }
        }
      } catch (err) {
        console.warn('[CandidateFullReportView] Error cargando evaluaciones:', err);
      } finally {
        if (isMounted) setLoadingResults(false);
      }
    };
    fetchResults();
    return () => { isMounted = false; };
  }, [candidate.id, candidate.email, process?.id, candidate.testId]);

  const hasKnowledge = knowledgeResults.length > 0;
  const hasDisc = Boolean(discResult);
  const avgKnowledgeScore20 = hasKnowledge
    ? Math.round((knowledgeResults.reduce((sum, item) => sum + (Number(item.puntaje) || 0), 0) / knowledgeResults.length) * 10) / 10
    : 0;
  const avgKnowledgePercent = hasKnowledge ? Math.round((avgKnowledgeScore20 / 20) * 100) : 0;

  const availableProcesses = (allProcesses && allProcesses.length > 0) ? allProcesses : [
    { id: 'proc-gea-01', title: 'POSTPAGO CHILE PRUEBA 2026 09 28' } as EvaluationTest,
    { id: 'proc-gea-02', title: 'ASESOR DE VENTAS BANCO RIPLEY' } as EvaluationTest,
    { id: 'proc-gea-03', title: 'ATENCIÓN AL CLIENTE CLARO PERÚ' } as EvaluationTest,
    { id: 'proc-gea-04', title: 'CALL CENTER RETENCIONES ENTEL' } as EvaluationTest,
    { id: 'proc-gea-05', title: 'TELEOPERADOR COBRANZAS TEMPRANAS INTERBANK' } as EvaluationTest
  ];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const toggleAccordion = (index: number) => {
    const next = new Set(openAccordions);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setOpenAccordions(next);
  };

  const initials = (candidate.fullName || 'JA')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');

  // Diccionario exhaustivo de definiciones conductuales
  const COMPETENCY_DESCRIPTIONS: Record<string, string> = {
    'Orientación al Cliente': 'Actitud genuina de comprender y atender al cliente, priorizando sus necesidades y buscando generar una experiencia positiva y de confianza en cada interacción.',
    'Integridad': 'Coherencia entre valores, principios éticos y acciones, expresándose con honestidad y responsabilidad y proyectando una conducta confiable que refuerza la credibilidad y la cultura ética de la organización.',
    'Temple y Serenidad': 'Calma sostenida para enfrentar presión o incertidumbre, respondiendo con equilibrio emocional, claridad y objetividad, y transmitiendo estabilidad al abordar desafíos o conflictos.',
    'Orientación y adaptabilidad a las ventas': 'Disposición flexible para desenvolverse con eficacia en distintos entornos comerciales, ajustando el estilo y el enfoque para conectar con el cliente y facilitar el logro de resultados.',
    'Comunicación efectiva': 'Capacidad para transmitir ideas con claridad y coherencia, ajustando el mensaje al contexto y asegurando una comprensión precisa que facilite interacciones fluidas y constructivas.',
    'Trabajo en equipo y colaboración': 'Habilidad para integrarse activamente y cooperar con otros hacia metas compartidas, fomentando relaciones de confianza y apoyo mutuo.',
    'Orientación a Resultados & Eficiencia': 'Compromiso constante para superar objetivos establecidos optimizando el tiempo y los recursos disponibles con altos estándares de calidad.',
    'Autorregulación Emocional bajo Presión': 'Control emocional y serenidad ante situaciones de estrés, alta carga de trabajo o contingencias críticas.',
    'Toma de Decisiones en Contingencias': 'Capacidad de resolución oportuna y estructurada ante problemas imprevistos, eligiendo el curso de acción más adecuado.',
    'Pensamiento Crítico y Solución de Problemas': 'Capacidad de analizar situaciones complejas, descomponer problemas en elementos clave y proponer soluciones efectivas.',
    'Negociación Asertiva': 'Capacidad de alcanzar acuerdos constructivos buscando el beneficio mutuo y defendiendo intereses clave con firmeza y respeto.',
    'Construcción de confianza': 'Actitud honesta, transparente y coherente que genera credibilidad y vínculos seguros y duraderos con clientes y compañeros.',
    'Empatía y sensibilidad social': 'Habilidad para sintonizar con los sentimientos y perspectivas de los demás, respondiendo con consideración y respeto.',
    'Fidelización de relaciones': 'Capacidad de cultivar relaciones sólidas y leales a largo plazo tanto con clientes internos como externos.'
  };

  // Mapeo detallado de las competencias activas del perfil y los resultados reales del candidato
  const activeCompetenciesData = useMemo(() => {
    return activeProfileCompetencies.map(compName => {
      const rawClean = compName.trim().toLowerCase();

      // Buscar si el postulante tiene resultado guardado en evaluaciones_competencias
      const match = competencyResults.find(r => {
        const rName = (r.competencia || '').trim().toLowerCase();
        return rName === rawClean || rName.includes(rawClean) || rawClean.includes(rName);
      });

      const isCompleted = Boolean(match);
      const scoreNum = match ? Number(match.puntaje ?? 0) : 0;
      const scorePercent = match?.puntajeMaximo === 20 ? Math.round((scoreNum / 20) * 100) : scoreNum;
      const isPassed = isCompleted && scorePercent >= minApprovalScore;
      const levelStr = match?.nivel || (scorePercent >= minApprovalScore ? 'Apto' : scorePercent >= 50 ? 'En Desarrollo' : 'No Apto');
      const desc = COMPETENCY_DESCRIPTIONS[compName] || 'Evaluación conductual de aptitudes y desempeño profesional orientada a la vacante.';

      return {
        name: compName,
        isCompleted,
        isPassed,
        score: scorePercent,
        level: levelStr,
        desc,
        tiempoSegundos: match?.tiempoSegundos,
        completadoEn: match?.completadoEn
      };
    });
  }, [activeProfileCompetencies, competencyResults, minApprovalScore]);

  // Total de competencias requeridas en el perfil
  const totalChosenCompsCount = activeProfileCompetencies.length > 0
    ? activeProfileCompetencies.length
    : (activeCompetenciesData.length > 0 ? activeCompetenciesData.length : 1);

  const completedComps = activeCompetenciesData.filter(c => c.isCompleted);
  const hasCompetenciesEvaluated = completedComps.length > 0;

  // Porcentaje total obtenido en competencias: promedio sobre la totalidad de competencias elegidas para evaluar
  const sumCompetenciesScores = activeCompetenciesData.reduce((acc, c) => acc + (c.isCompleted ? c.score : 0), 0);
  const totalCompetencyPercent = Math.round(sumCompetenciesScores / totalChosenCompsCount);

  // Promedio sólo de las completadas
  const avgCompletedCompPercent = completedComps.length > 0
    ? Math.round(completedComps.reduce((acc, c) => acc + c.score, 0) / completedComps.length)
    : 0;

  // Estado de evaluaciones de conocimientos
  const hasKnowledgeEvaluated = hasKnowledge && knowledgeResults.length > 0;
  const hasEvaluatedTests = hasKnowledgeEvaluated || hasCompetenciesEvaluated || hasDisc;

  // Resultado Final: porcentaje de todas las evaluaciones activas rendidas
  let scoreVal = 0;
  if (hasKnowledgeEvaluated && hasCompetenciesEvaluated) {
    scoreVal = Math.round((avgKnowledgePercent + totalCompetencyPercent) / 2);
  } else if (hasCompetenciesEvaluated) {
    scoreVal = totalCompetencyPercent;
  } else if (hasKnowledgeEvaluated) {
    scoreVal = avgKnowledgePercent;
  } else if (candidate.scores?.overall && candidate.scores.overall > 0) {
    scoreVal = candidate.scores.overall;
  }


  // Número de reinicios del postulante
  const retryCount = candidate.retryCount || (() => {
    try {
      if (typeof window !== 'undefined') {
        const raw = localStorage.getItem('evaluar_candidate_retries');
        if (raw) return Number(JSON.parse(raw)[candidate.id] || 0);
      }
    } catch {}
    return 0;
  })();

  // Intentos previos de Competencias que no corresponden a la oportunidad activa
  const previousCompetencyAttempts = useMemo(() => {
    return historyCompetencies.filter(h => {
      const isCurrentActive = competencyResults.some(cr => 
        (cr.id && cr.id === h.id) || 
        ((cr.completadoEn || cr.completado_en) === (h.completadoEn || h.completado_en))
      );
      return !isCurrentActive;
    });
  }, [historyCompetencies, competencyResults]);

  // Intentos previos de Conocimientos que no corresponden a la oportunidad activa
  const previousKnowledgeAttempts = useMemo(() => {
    return historyKnowledge.filter(h => {
      const isCurrentActive = knowledgeResults.some(kr => 
        (kr.id && kr.id === h.id) || 
        ((kr.completado_en || kr.completadoEn) === (h.completado_en || h.completadoEn))
      );
      return !isCurrentActive;
    });
  }, [historyKnowledge, knowledgeResults]);

  // Intentos previos de DISC si hubo reinicio
  const previousDiscAttempts = useMemo(() => {
    return historyDisc.filter(h => {
      const isCurrentActive = discResult && (
        (discResult.id && discResult.id === h.id) ||
        ((discResult.completado_en || discResult.completadoEn) === (h.completado_en || h.completadoEn))
      );
      return !isCurrentActive;
    });
  }, [historyDisc, discResult]);

  // Total de intentos archivados en el histórico
  const totalHistoricalResetsCount = previousCompetencyAttempts.length + previousKnowledgeAttempts.length + previousDiscAttempts.length;

  // Preguntas del acordeón de descripción (las 10 preguntas exactas de la captura de Evaluar)
  const ACCORDION_QUESTIONS = [
    {
      q: '¿Cuáles son sus características principales?',
      a: 'Posee alta orientación a las personas, carácter afable y empático. Actúa como mediador natural en equipos de trabajo, buscando mantener la armonía, estabilidad y un ambiente de colaboración libre de confrontaciones directas.'
    },
    {
      q: '¿Cómo es su tipo de liderazgo?',
      a: 'Liderazgo participativo y de apoyo (servant leadership). Prefiere guiar mediante el ejemplo, el consenso y la persuasión amable antes que la imposición de autoridad estricta.'
    },
    {
      q: '¿Cuáles son sus fortalezas?',
      a: 'Excelente capacidad de escucha activa, paciencia ante interlocutores difíciles, optimismo contagioso, lealtad hacia los acuerdos de equipo y alta disposición de servicio.'
    },
    {
      q: '¿Cuáles son sus miedos?',
      a: 'El conflicto abierto, la hostilidad interpersonal no resuelta y los cambios abruptos e impredecibles que alteren la estabilidad de su entorno habitual.'
    },
    {
      q: '¿Cuáles son sus debilidades?',
      a: 'Dificultad ocasional para decir "no", tendencia a postergar decisiones impopulares o disciplinarias y propensión a absorber el estrés emocional de los demás.'
    },
    {
      q: '¿Cuáles son sus oportunidades de crecimiento?',
      a: 'Desarrollar mayor asertividad para comunicar límites firmes, acelerar tiempos de respuesta en escenarios de alta presión y cultivar tolerancia al debate constructivo.'
    },
    {
      q: '¿Cómo comunicarse con este tipo de personalidad?',
      a: 'Utilizar un tono cálido y respetuoso, mostrar genuino interés personal, evitar confrontaciones públicas y presentar los cambios con anticipación y fundamentación clara.'
    },
    {
      q: '¿Cómo aprende?',
      a: 'A través de dinámicas grupales, interacción con mentores y ejemplos prácticos basados en experiencias humanas reales y retroalimentación empática.'
    },
    {
      q: '¿Qué le motiva en el trabajo?',
      a: 'Sentirse valorado en su equipo, trabajar en un clima laboral amigable y saber que su labor contribuye al bienestar de sus compañeros y usuarios.'
    },
    {
      q: '¿Qué le desmotiva en el trabajo?',
      a: 'Ambientes laborales tóxicos o hipercompetitivos, falta de reconocimiento humano y órdenes autoritarias sin espacio para el diálogo.'
    }
  ];

  // Subfactores DISC de la captura
  const SUBFACTORES = [
    {
      code: 'D · DOMINANCIA',
      desc: 'Conducta orientada a la acción, a la rápida solución de problemas, a la toma de decisiones y a la asunción de riesgos. Al dominante le gusta tomar decisiones por sí mismo y para otros.',
      val: 4,
      color: 'bg-rose-500',
      trackColor: 'bg-rose-100 dark:bg-rose-950/40'
    },
    {
      code: 'DI · DINÁMICO',
      desc: 'Representa la combinación de los factores dominancia e influyente que se caracteriza por: automotivación, independencia, entusiasmo, influencia.',
      val: 5,
      color: 'bg-orange-500',
      trackColor: 'bg-orange-100 dark:bg-orange-950/40'
    },
    {
      code: 'I · INFLUENCIA',
      desc: 'Conducta orientada a las personas, a la interacción, a las relaciones interpersonales y al uso de tácticas persuasivas. Al influyente le gusta socializar y llevar a otros a través de la persuasión.',
      val: 6,
      color: 'bg-amber-400',
      trackColor: 'bg-amber-100 dark:bg-amber-950/40'
    },
    {
      code: 'IS · SOCIABLE',
      desc: 'Predisposición a generar confianza inmediata, trato cordial y capacidad innata para acoger a nuevos miembros en el equipo con calidez.',
      val: 8,
      color: 'bg-lime-500',
      trackColor: 'bg-lime-100 dark:bg-lime-950/40'
    },
    {
      code: 'S · ESTABILIDAD',
      desc: 'Consistencia metódica, perseverancia y ritmo constante en la ejecución de tareas programadas sin altibajos anímicos.',
      val: 7,
      color: 'bg-emerald-500',
      trackColor: 'bg-emerald-100 dark:bg-emerald-950/40'
    },
    {
      code: 'SC · COLABORADOR',
      desc: 'Alineamiento riguroso con estándares de calidad y soporte paciente a los objetivos colectivos de la campaña.',
      val: 7,
      color: 'bg-teal-500',
      trackColor: 'bg-teal-100 dark:bg-teal-950/40'
    },
    {
      code: 'C · CUMPLIMIENTO',
      desc: 'Apego a normativas, análisis de detalles y comprobación responsable de información antes de su emisión.',
      val: 6,
      color: 'bg-cyan-600',
      trackColor: 'bg-cyan-100 dark:bg-cyan-950/40'
    }
  ];

  return (
    <div className="space-y-5 animate-in fade-in select-none relative pb-12">
      
      {/* Toast Notificación */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#1F2A5E] text-white text-xs font-bold shadow-xl border border-white/20 animate-in slide-in-from-bottom-2">
          {toastMessage}
        </div>
      )}

      {/* Modal oficial de exportación a PDF (Flujo Evaluar v4.1.2) */}
      {showPrintModal && (
        <ExportReportModal
          candidate={candidate}
          process={process}
          onClose={() => setShowPrintModal(false)}
        />
      )}

      {/* Modal 3: Invitar a otro proceso */}
      {showInviteOtherProcessModal && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in zoom-in-95">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#6355DE]/10 text-[#6355DE] flex items-center justify-center">
                  <Send className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#161C3A] dark:text-white">
                    Invitar a otro proceso
                  </h3>
                  <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4]">
                    Transfiere o postula al candidato en una convocatoria activa adicional
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowInviteOtherProcessModal(false)}
                className="p-1.5 rounded-lg text-[#6B7494] hover:text-[#161C3A] hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Candidate Card Summary */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#151D3F] border border-slate-200/80 dark:border-[#2A3563] flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#1F2A5E] text-white font-black text-sm flex items-center justify-center">
                {initials || 'JA'}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-[#161C3A] dark:text-white truncate">
                  {candidate.fullName}
                </h4>
                <p className="text-xs text-[#6B7494] truncate">
                  {candidate.email} • {candidate.phone || '+51 984 561 230'}
                </p>
              </div>
            </div>

            {/* Process Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#161C3A] dark:text-white">
                Proceso de destino:
              </label>
              <select
                value={selectedTargetProcessId || (availableProcesses[0]?.id || '')}
                onChange={(e) => setSelectedTargetProcessId(e.target.value)}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] bg-white dark:bg-[#151D3F] text-[#161C3A] dark:text-white font-medium outline-none focus:border-[#6355DE]"
              >
                {availableProcesses.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Delivery Channels */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#161C3A] dark:text-white">
                Canales de notificación:
              </label>
              <div className="space-y-1.5 text-xs text-[#6B7494] dark:text-[#9AA5C4]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inviteViaEmail}
                    onChange={(e) => setInviteViaEmail(e.target.checked)}
                    className="rounded border-[#DDE2EF] text-[#6355DE] focus:ring-0"
                  />
                  <span>Enviar invitación con enlace único al correo ({candidate.email})</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inviteViaWhatsApp}
                    onChange={(e) => setInviteViaWhatsApp(e.target.checked)}
                    className="rounded border-[#DDE2EF] text-[#6355DE] focus:ring-0"
                  />
                  <span>Enviar recordatorio y enlace por WhatsApp ({candidate.phone || '+51 984 561 230'})</span>
                </label>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowInviteOtherProcessModal(false)}
                className="px-4 py-2.5 rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] text-xs font-bold text-[#6B7494] hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetProcId = selectedTargetProcessId || availableProcesses[0]?.id || 'proc-gea-01';
                  const procObj = availableProcesses.find(p => p.id === targetProcId);
                  if (onInviteToProcess) {
                    onInviteToProcess(candidate.id, targetProcId);
                  }
                  showToast(`✓ Invitación despachada a ${candidate.fullName} para "${procObj?.title || 'nuevo proceso'}"`);
                  setShowInviteOtherProcessModal(false);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#6355DE] hover:bg-[#5244CD] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
              >
                Enviar invitación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Invitar a prueba Trust */}
      {showTrustModal && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in zoom-in-95">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#6355DE] text-white flex items-center justify-center shadow-xs">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 11l-1.5-1.5a2 2 0 0 0-2.8 0L12 11" />
                    <path d="M10 9l-2-2a2 2 0 0 0-2.8 0L2 10.2a2 2 0 0 0 0 2.8l4 4a2 2 0 0 0 2.8 0l3.2-3.2" />
                    <path d="M14 13l2.8 2.8a2 2 0 0 0 2.8 0l2.4-2.4a2 2 0 0 0 0-2.8l-4-4" />
                    <path d="M7 15l2 2" />
                    <path d="M15 9l2 2" />
                  </svg>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-[#161C3A] dark:text-white">
                      Invitar a prueba Trust
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#6355DE]/10 text-[#6355DE] text-[10px] font-black flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Especial
                    </span>
                  </div>
                  <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4]">
                    Evaluación de Confianza, Lealtad y Veracidad Conductual
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowTrustModal(false)}
                className="p-1.5 rounded-lg text-[#6B7494] hover:text-[#161C3A] hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Description */}
            <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4] leading-relaxed">
              El módulo <strong>Trust</strong> aplica 40 reactivos situacionales calibrados para detectar propensión a deshonestidad, fraude interno o inconsistencia en campañas de atención y cobranza.
            </p>

            {/* Target candidate card */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#151D3F] border border-slate-200/80 dark:border-[#2A3563] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#161C3A] dark:text-white">{candidate.fullName}</span>
                <span className="text-[11px] font-bold text-[#6355DE]">Ranking 1°</span>
              </div>
              <p className="text-xs text-[#6B7494]">{candidate.email} • {candidate.phone || '+51 984 561 230'}</p>
            </div>

            {/* Test details grid */}
            <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#151D3F] border border-slate-100 dark:border-[#2A3563]">
                <span className="text-[10px] text-[#6B7494] block">Duración</span>
                <strong className="text-[#161C3A] dark:text-white">20 min</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#151D3F] border border-slate-100 dark:border-[#2A3563]">
                <span className="text-[10px] text-[#6B7494] block">Reactivos</span>
                <strong className="text-[#161C3A] dark:text-white">40 casos</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#151D3F] border border-slate-100 dark:border-[#2A3563]">
                <span className="text-[10px] text-[#6B7494] block">Validez</span>
                <strong className="text-[#6355DE]">48 horas</strong>
              </div>
            </div>

            {/* Delivery Channels */}
            <div className="space-y-1.5 text-xs text-[#6B7494] dark:text-[#9AA5C4]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inviteViaEmail}
                  onChange={(e) => setInviteViaEmail(e.target.checked)}
                  className="rounded border-[#DDE2EF] text-[#6355DE] focus:ring-0"
                />
                <span>Notificar por Correo Electrónico ({candidate.email})</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inviteViaWhatsApp}
                  onChange={(e) => setInviteViaWhatsApp(e.target.checked)}
                  className="rounded border-[#DDE2EF] text-[#6355DE] focus:ring-0"
                />
                <span>Notificar por WhatsApp ({candidate.phone || '+51 984 561 230'})</span>
              </label>
            </div>

            {/* Footer */}
            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowTrustModal(false)}
                className="px-4 py-2.5 rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] text-xs font-bold text-[#6B7494] hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  showToast(`✓ Invitación a prueba Trust despachada exitosamente a ${candidate.email}`);
                  setShowTrustModal(false);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#6355DE] hover:bg-[#5244CD] text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-2 transition-colors"
              >
                <span>Despachar prueba Trust</span>
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 5: Invitar a prueba Safer */}
      {showSaferModal && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in zoom-in-95">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#6355DE] text-white flex items-center justify-center shadow-xs">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-[#161C3A] dark:text-white">
                      Invitar a prueba Safer
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#6355DE]/10 text-[#6355DE] text-[10px] font-black flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Especial
                    </span>
                  </div>
                  <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4]">
                    Evaluación de Integridad y Prevención de Riesgos Operativos
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSaferModal(false)}
                className="p-1.5 rounded-lg text-[#6B7494] hover:text-[#161C3A] hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Description */}
            <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4] leading-relaxed">
              El módulo <strong>Safer</strong> evalúa el compromiso con la seguridad de la información corporativa, el manejo de datos de clientes y el cumplimiento estricto de políticas contra incidentes.
            </p>

            {/* Target candidate card */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#151D3F] border border-slate-200/80 dark:border-[#2A3563] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#161C3A] dark:text-white">{candidate.fullName}</span>
                <span className="text-[11px] font-bold text-[#6355DE]">Ranking 1°</span>
              </div>
              <p className="text-xs text-[#6B7494]">{candidate.email} • {candidate.phone || '+51 984 561 230'}</p>
            </div>

            {/* Test details grid */}
            <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#151D3F] border border-slate-100 dark:border-[#2A3563]">
                <span className="text-[10px] text-[#6B7494] block">Duración</span>
                <strong className="text-[#161C3A] dark:text-white">18 min</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#151D3F] border border-slate-100 dark:border-[#2A3563]">
                <span className="text-[10px] text-[#6B7494] block">Reactivos</span>
                <strong className="text-[#161C3A] dark:text-white">35 casos</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#151D3F] border border-slate-100 dark:border-[#2A3563]">
                <span className="text-[10px] text-[#6B7494] block">Validez</span>
                <strong className="text-[#6355DE]">48 horas</strong>
              </div>
            </div>

            {/* Delivery Channels */}
            <div className="space-y-1.5 text-xs text-[#6B7494] dark:text-[#9AA5C4]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inviteViaEmail}
                  onChange={(e) => setInviteViaEmail(e.target.checked)}
                  className="rounded border-[#DDE2EF] text-[#6355DE] focus:ring-0"
                />
                <span>Notificar por Correo Electrónico ({candidate.email})</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inviteViaWhatsApp}
                  onChange={(e) => setInviteViaWhatsApp(e.target.checked)}
                  className="rounded border-[#DDE2EF] text-[#6355DE] focus:ring-0"
                />
                <span>Notificar por WhatsApp ({candidate.phone || '+51 984 561 230'})</span>
              </label>
            </div>

            {/* Footer */}
            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowSaferModal(false)}
                className="px-4 py-2.5 rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] text-xs font-bold text-[#6B7494] hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  showToast(`✓ Invitación a prueba Safer despachada exitosamente a ${candidate.email}`);
                  setShowSaferModal(false);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#6355DE] hover:bg-[#5244CD] text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-2 transition-colors"
              >
                <span>Despachar prueba Safer</span>
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 6: Enviar a no deseados */}
      {showNoDeseadosModal && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 flex items-center justify-center">
                  <UserX className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#161C3A] dark:text-white">
                    Enviar a "No deseados"
                  </h3>
                  <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4]">
                    Descalificar candidato del proceso
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowNoDeseadosModal(false)}
                className="p-1.5 rounded-lg text-[#6B7494] hover:text-[#161C3A] hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Description */}
            <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4] leading-relaxed">
              ¿Estás seguro de mover a <strong>{candidate.fullName}</strong> a la bandeja de No Deseados? El candidato será descalificado de la convocatoria activa <strong>{process?.title || 'POSTPAGO CHILE PRUEBA'}</strong>.
            </p>

            {/* Motivo selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#161C3A] dark:text-white">
                Motivo de descarte:
              </label>
              <select
                value={noDeseadosReason}
                onChange={(e) => setNoDeseadosReason(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] bg-white dark:bg-[#151D3F] text-[#161C3A] dark:text-white outline-none focus:border-rose-500"
              >
                <option value="Perfil no ajustado al arquetipo requerido">Perfil no ajustado al arquetipo requerido</option>
                <option value="Puntaje psicométrico DISC insuficiente">Puntaje psicométrico DISC fuera de rango esperado</option>
                <option value="Incompatibilidad de horarios o disponibilidad">Incompatibilidad de horarios / disponibilidad</option>
                <option value="Inconsistencia en respuestas situacionales">Inconsistencia en respuestas situacionales</option>
                <option value="Descarte administrativo general">Descarte administrativo general</option>
              </select>
            </div>

            {/* Footer */}
            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowNoDeseadosModal(false)}
                className="px-4 py-2.5 rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] text-xs font-bold text-[#6B7494] hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onMoveToNoDeseados) {
                    onMoveToNoDeseados(candidate.id);
                  }
                  if (onNavigateToTab) {
                    onNavigateToTab('NO_DESEADOS');
                  } else {
                    onBack();
                  }
                  showToast(`Candidato ${candidate.fullName} movido a la bandeja No Deseados`);
                  setShowNoDeseadosModal(false);
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
              >
                Confirmar y Descalificar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. TOP PROCESS HEADER (IDÉNTICO A LA CAPTURA) */}
      <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-4 sm:p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] text-[#1F2A5E] dark:text-[#5B8AE0] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5 cursor-pointer transition-colors shrink-0 shadow-2xs"
              title="Volver a la lista de candidatos"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-black text-[#1F2A5E] dark:text-white tracking-tight uppercase">
                {process?.title || 'POSTPAGO CHILE PRUEBA 2026 09 28'}
              </h1>
              
              <span className="px-3 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-[#065F46]/20 text-[#10B981] font-bold text-xs border border-[#10B981]/30">
                En progreso
              </span>

              <span className="flex items-center gap-1.5 text-xs text-[#6B7494] dark:text-[#9AA5C4] font-medium">
                <span>Lanzado Por:</span>
                <strong className="text-[#161C3A] dark:text-white font-semibold">
                  {process?.launchedBy && !process.launchedBy.includes('Tania León') ? process.launchedBy : (AuthStorage.getSession()?.fullName ? `${AuthStorage.getSession()!.fullName} (Selección)` : 'Luis Zapata (Selección)')}
                </strong>
              </span>

              <span className="w-6 h-6 rounded-md bg-[#5844D8]/10 text-[#5844D8] font-black text-xs flex items-center justify-center border border-[#5844D8]/20">
                A+
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => showToast('Opciones avanzadas del proceso')}
              className="p-2.5 rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] text-[#6B7494] hover:text-[#161C3A] cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>

        </div>
      </div>

      {/* 2. LAYOUT PRINCIPAL DE 2 COLUMNAS (PANEL CANDIDATO + INFORME PSICOMÉTRICO) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        {/* ========================================================================= */}
        {/* COLUMNA IZQUIERDA: TARJETA DEL CANDIDATO (EXACTA A CAPTURAS DE EVALUAR) */}
        {/* ========================================================================= */}
        <div className="lg:col-span-4 bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-4 sm:p-5 shadow-2xs space-y-5 lg:sticky lg:top-4 relative">
          
          {/* Header del Candidato: Avatar, Nombre, Ranking y Menú Contextual Exacto */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* Avatar con emoji superpuesto */}
              <div className="relative shrink-0">
                <div className="w-13 h-13 rounded-full bg-[#1F2A5E] text-white font-black text-lg flex items-center justify-center shadow-xs">
                  {initials || 'JA'}
                </div>
                <span className="absolute -top-1 -left-1 w-6 h-6 rounded-full bg-white dark:bg-[#182044] shadow-xs flex items-center justify-center text-xs">
                  😊
                </span>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-[#161C3A] dark:text-white leading-tight">
                  {candidate.fullName || 'Jean Carlos Baldeon'}
                </h2>
                <div className="flex items-center gap-1.5 text-xs text-[#6B7494] mt-1 font-semibold">
                  <span>📋 Ranking:</span>
                  <span className="text-[#161C3A] dark:text-white font-bold">1°</span>
                </div>
              </div>
            </div>

            {/* Menú de 3 puntos y WhatsApp (Exacto a las capturas del usuario) */}
            <div className="flex flex-col items-end gap-2 relative">
              <button
                type="button"
                onClick={() => setCandidateMenuOpen(!candidateMenuOpen)}
                className="w-8 h-8 rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] text-[#6B7494] hover:text-[#161C3A] hover:bg-slate-50 dark:hover:bg-white/5 flex items-center justify-center cursor-pointer shadow-2xs transition-colors"
                title="Opciones del candidato"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              <a
                href={candidate.phone ? `https://wa.me/${candidate.phone.replace(/\D/g, '')}` : '#'}
                target="_blank"
                rel="noreferrer"
                className="p-1 rounded-full text-emerald-600 hover:text-emerald-700 cursor-pointer"
                title="Contactar por WhatsApp"
              >
                <MessageCircle className="w-4 h-4" />
              </a>

              {/* ========================================================================= */}
              {/* MENÚ DESPLEGABLE CON LAS 7 OPCIONES FUNCIONALES (CAPTURA 2 DEL USUARIO) */}
              {/* ========================================================================= */}
              {candidateMenuOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setCandidateMenuOpen(false)} 
                  />
                  <div 
                    className="absolute right-0 top-10 z-50 bg-white dark:bg-[#182044] border border-[#DDE2EF] dark:border-[#2A3563] rounded-2xl shadow-2xl p-2 min-w-[250px] space-y-1 text-xs animate-in zoom-in-95"
                    onClick={e => e.stopPropagation()}
                  >
                    
                    {/* 1. Descargar informe */}
                    <button
                      type="button"
                      onClick={() => {
                        setCandidateMenuOpen(false);
                        setShowPrintModal(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[#6B7494] hover:text-[#161C3A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5 font-medium transition-colors text-left cursor-pointer"
                    >
                      <FileDown className="w-4 h-4 text-[#6B7494] shrink-0" />
                      <span>Descargar informe</span>
                    </button>

                    {/* 2. Comparar candidato */}
                    <button
                      type="button"
                      onClick={() => {
                        setCandidateMenuOpen(false);
                        if (onNavigateToTab) {
                          onNavigateToTab('COMPARADOR');
                        } else {
                          onBack();
                        }
                        showToast(`✓ Redirigiendo al comparador con ${candidate.fullName}`);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[#6B7494] hover:text-[#161C3A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5 font-medium transition-colors text-left cursor-pointer"
                    >
                      <ArrowLeftRight className="w-4 h-4 text-[#6B7494] shrink-0" />
                      <span>Comparar candidato</span>
                    </button>

                    {/* 3. Invitar a otro proceso */}
                    <button
                      type="button"
                      onClick={() => {
                        setCandidateMenuOpen(false);
                        setShowInviteOtherProcessModal(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[#6B7494] hover:text-[#161C3A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5 font-medium transition-colors text-left cursor-pointer"
                    >
                      <Send className="w-4 h-4 text-[#6B7494] shrink-0" />
                      <span>Invitar a otro proceso</span>
                    </button>

                    {/* 4. Invitar a prueba Trust (Píldora Púrpura Destacada con Estrella) */}
                    <button
                      type="button"
                      onClick={() => {
                        setCandidateMenuOpen(false);
                        setShowTrustModal(true);
                      }}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#6355DE] hover:bg-[#5244CD] text-white font-semibold transition-colors text-left shadow-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <svg className="w-4 h-4 text-white shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 11l-1.5-1.5a2 2 0 0 0-2.8 0L12 11" />
                          <path d="M10 9l-2-2a2 2 0 0 0-2.8 0L2 10.2a2 2 0 0 0 0 2.8l4 4a2 2 0 0 0 2.8 0l3.2-3.2" />
                          <path d="M14 13l2.8 2.8a2 2 0 0 0 2.8 0l2.4-2.4a2 2 0 0 0 0-2.8l-4-4" />
                          <path d="M7 15l2 2" />
                          <path d="M15 9l2 2" />
                        </svg>
                        <span>Invitar a prueba Trust</span>
                      </div>
                      <Sparkles className="w-3.5 h-3.5 text-white/90 shrink-0" />
                    </button>

                    {/* 5. Invitar a prueba Safer (Píldora Púrpura Destacada con Estrella) */}
                    <button
                      type="button"
                      onClick={() => {
                        setCandidateMenuOpen(false);
                        setShowSaferModal(true);
                      }}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#6355DE] hover:bg-[#5244CD] text-white font-semibold transition-colors text-left shadow-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <Shield className="w-4 h-4 text-white shrink-0" />
                        <span>Invitar a prueba Safer</span>
                      </div>
                      <Sparkles className="w-3.5 h-3.5 text-white/90 shrink-0" />
                    </button>

                    {/* 6. Enviar a "no deseados" */}
                    <button
                      type="button"
                      onClick={() => {
                        setCandidateMenuOpen(false);
                        setShowNoDeseadosModal(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[#6B7494] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 font-medium transition-colors text-left cursor-pointer"
                    >
                      <UserX className="w-4 h-4 text-[#6B7494] hover:text-rose-600 shrink-0" />
                      <span>Enviar a "no deseados"</span>
                    </button>

                    {/* 7. Enviar a Tablero */}
                    <button
                      type="button"
                      onClick={() => {
                        setCandidateMenuOpen(false);
                        if (onNavigateToTab) {
                          onNavigateToTab('TABLERO');
                        } else {
                          onBack();
                        }
                        showToast(`✓ Candidato ${candidate.fullName} transferido al Tablero Kanban`);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[#6B7494] hover:text-[#161C3A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5 font-medium transition-colors text-left cursor-pointer"
                    >
                      <svg className="w-4 h-4 text-[#6B7494] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <rect width="18" height="18" x="3" y="3" rx="2" />
                        <path d="M3 9h18" />
                        <path d="M3 15h18" />
                        <path d="M9 9v12" />
                      </svg>
                      <span>Enviar a Tablero</span>
                    </button>

                  </div>
                </>
              )}
            </div>
          </div>

          {/* Botón "+ Añadir" */}
          <div>
            <button
              type="button"
              onClick={() => showToast('Candidato guardado en tu preselección')}
              className="px-3 py-1 rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] text-xs font-bold text-[#6B7494] hover:text-[#161C3A] hover:border-[#1F2A5E] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Añadir</span>
            </button>
          </div>

          {/* Botones de Acción: Comenzar análisis (degradado) y Contratar (púrpura) */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => showToast('Iniciando sesión de análisis profundo')}
              className="w-full py-2.5 px-4 rounded-xl bg-linear-to-r from-[#9370DB] via-[#D87093] to-[#FF82A9] text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-xs cursor-pointer hover:opacity-95 transition-opacity"
            >
              <Sparkles className="w-4 h-4" />
              <span>Comenzar análisis</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onHireCandidate) onHireCandidate(candidate.id);
                showToast(`✓ ¡${candidate.fullName} marcado como Contratado!`);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#5844D8] hover:bg-[#4837BA] text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors"
            >
              <Target className="w-4 h-4" />
              <span>Contratar</span>
            </button>
          </div>

          {/* Email row */}
          <div className="pt-2 border-t border-[#DDE2EF]/60 dark:border-[#2A3563]/60 text-xs text-[#6B7494] flex items-center gap-2 truncate">
            <span>✉</span>
            <span className="truncate">{candidate.email || 'carlosporsiempre345@gmail.com'}</span>
          </div>

          {/* Gauge Circular de Adecuación - Puntaje Real */}
          <div className="flex flex-col items-center justify-center pt-3 space-y-4">
            {hasEvaluatedTests || scoreVal > 0 ? (
              <div className="flex flex-col items-center gap-3 py-2 w-full">
                {/* Círculo con puntaje porcentaje final */}
                <div className="relative w-32 h-32 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-slate-100 dark:text-slate-800"
                      strokeWidth="3.2"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className={scoreVal >= 80 ? 'text-[#2FA58B]' : scoreVal >= 60 ? 'text-amber-500' : 'text-rose-500'}
                      strokeDasharray={`${scoreVal}, 100`}
                      strokeLinecap="round"
                      strokeWidth="3.2"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className={`text-3xl font-black tracking-tight ${scoreVal >= 80 ? 'text-[#2FA58B]' : scoreVal >= 60 ? 'text-amber-500' : 'text-rose-500'}`}>
                      {scoreVal}%
                    </span>
                    <span className="text-[10px] text-[#6B7494] font-semibold mt-0.5">Puntaje Final</span>
                  </div>
                </div>

                {/* Desglose real por tipo de evaluación del proceso */}
                <div className="w-full space-y-2 pt-1">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#6B7494] dark:text-[#9AA5C4]">Conocimientos</span>
                      <span className={`font-bold ${hasKnowledgeEvaluated ? 'text-[#161C3A] dark:text-white' : 'text-slate-400'}`}>
                        {hasKnowledgeEvaluated ? `${avgKnowledgePercent}%` : 'Pendiente'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-purple-500 rounded-full transition-all" style={{ width: `${avgKnowledgePercent}%` }} />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#6B7494] dark:text-[#9AA5C4]">Competencias</span>
                      <span className={`font-bold ${hasCompetenciesEvaluated ? 'text-[#161C3A] dark:text-white' : 'text-slate-400'}`}>
                        {hasCompetenciesEvaluated ? `${totalCompetencyPercent}%` : 'Pendiente'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-sky-500 rounded-full transition-all" style={{ width: `${totalCompetencyPercent}%` }} />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#6B7494] dark:text-[#9AA5C4]">DISC</span>
                      <span className={`font-bold ${discResult ? 'text-lime-600 dark:text-lime-400' : 'text-slate-400'}`}>
                        {discResult?.perfil_dominante ? discResult.perfil_dominante.split('/')[0].trim() : (discResult ? 'Completado' : 'Pendiente')}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-lime-500 rounded-full transition-all" style={{ width: discResult ? '100%' : '0%' }} />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Sin puntaje - examen pendiente */
              <div className="w-full flex flex-col items-center gap-3 py-3">
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-slate-100 dark:text-slate-800"
                      strokeWidth="3.2"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-black text-slate-300 dark:text-slate-600">—</span>
                    <span className="text-[9px] text-slate-400 font-semibold mt-0.5">Pendiente</span>
                  </div>
                </div>
                <div className="w-full space-y-2">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#6B7494] dark:text-[#9AA5C4]">Conocimientos</span>
                    <span className="text-slate-300 dark:text-slate-600 font-bold">—</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800" />

                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#6B7494] dark:text-[#9AA5C4]">Competencias</span>
                    <span className="text-slate-300 dark:text-slate-600 font-bold">—</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800" />

                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#6B7494] dark:text-[#9AA5C4]">DISC</span>
                    <span className="text-slate-300 dark:text-slate-600 font-bold">—</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800" />
                </div>
                <p className="text-[10px] text-center text-slate-400 dark:text-slate-600 leading-relaxed px-2">
                  El postulante aún no ha completado las evaluaciones
                </p>
              </div>
            )}
          </div>


        </div>

        {/* ========================================================================= */}
        {/* COLUMNA DERECHA: INFORME PSICOMÉTRICO DISC (EXACTA A CAPTURAS DE EVALUAR) */}
        {/* ========================================================================= */}
        <div className="lg:col-span-8 bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-4 sm:p-6 shadow-2xs space-y-6">
          
          {/* Tabs Superiores: DISC (con icono 4 colores) vs Competencias 🎓 */}
          <div className="flex items-center justify-between gap-3 border-b border-[#DDE2EF] dark:border-[#2A3563] pb-3">
            <div className="flex items-center gap-5 sm:gap-8 overflow-x-auto pb-1 sm:pb-0">
              
              {/* Tab 1: DISC */}
              {/* Tab Conocimientos */}
              <button
                type="button"
                onClick={() => setActiveMainTab('CONOCIMIENTOS')}
                className={`flex items-center gap-2 pb-2 sm:-mb-3 border-b-2 font-bold text-xs sm:text-sm cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeMainTab === 'CONOCIMIENTOS'
                    ? 'border-[#5844D8] text-[#5844D8] dark:text-[#8B7CFF]'
                    : 'border-transparent text-[#6B7494] hover:text-[#161C3A]'
                }`}
              >
                <BookOpen className="w-4 h-4 text-purple-500" />
                <span>Conocimientos</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMainTab('DISC')}
                className={`flex items-center gap-2 pb-2 sm:-mb-3 border-b-2 font-bold text-xs sm:text-sm cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeMainTab === 'DISC'
                    ? 'border-[#5844D8] text-[#5844D8] dark:text-[#8B7CFF]'
                    : 'border-transparent text-[#6B7494] hover:text-[#161C3A]'
                }`}
              >
                <div className="w-4 h-4 rounded-full bg-linear-to-tr from-rose-500 via-amber-400 to-emerald-500 flex items-center justify-center">
                  <span className="text-[7px] font-black text-white">D</span>
                </div>
                <span>DISC</span>
              </button>

              {/* Tab 2: Competencias */}
              <button
                type="button"
                onClick={() => setActiveMainTab('COMPETENCIAS')}
                className={`flex items-center gap-2 pb-2 sm:-mb-3 border-b-2 font-bold text-xs sm:text-sm cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeMainTab === 'COMPETENCIAS'
                    ? 'border-[#5844D8] text-[#5844D8] dark:text-[#8B7CFF]'
                    : 'border-transparent text-[#6B7494] hover:text-[#161C3A]'
                }`}
              >
                <GraduationCap className="w-4 h-4 text-emerald-500" />
                <span>Competencias</span>
              </button>

              {/* Tab 3: Historial de Reinicios (al costado de Competencias) */}
              <button
                type="button"
                onClick={() => setActiveMainTab('HISTORIAL')}
                className={`flex items-center gap-2 pb-2 sm:-mb-3 border-b-2 font-bold text-xs sm:text-sm cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeMainTab === 'HISTORIAL'
                    ? 'border-[#5844D8] text-[#5844D8] dark:text-[#8B7CFF]'
                    : 'border-transparent text-[#6B7494] hover:text-[#161C3A]'
                }`}
              >
                <History className="w-4 h-4 text-amber-500" />
                <span>Historial de Reinicios</span>
                {totalHistoricalResetsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 border border-amber-300/40">
                    {totalHistoricalResetsCount}
                  </span>
                )}
              </button>

            </div>

            {/* Badge Beta */}
            <span className="px-2.5 py-0.5 rounded-full bg-[#5844D8]/10 text-[#5844D8] text-[11px] font-extrabold flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>Beta</span>
            </span>
          </div>

          {/* ── PANEL CONOCIMIENTOS ── */}
            {activeMainTab === 'CONOCIMIENTOS' && (
              <div className="space-y-4 animate-in fade-in">
                {loadingResults ? (
                  <p className="text-xs text-slate-400 text-center py-8">Cargando resultados...</p>
                ) : !hasKnowledge ? (
                  <div className="text-center py-8 space-y-2">
                    <BookOpen className="w-10 h-10 text-slate-200 mx-auto" />
                    <p className="text-sm text-slate-400">No se han registrado evaluaciones de conocimiento</p>
                  </div>
                ) : (
                  <>
                    {/* Banner informativo de Criterio de Aprobación configurado en el Perfil para Conocimientos */}
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-[#151D3F] border border-[#DDE2EF] dark:border-[#2A3563] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-700 dark:text-indigo-300 shrink-0">
                          <Percent className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-xs font-bold text-[#1F2A5E] dark:text-white block">
                            Criterio del Perfil: Mínimo {knowledgeMinApprovalScore}% para Aprobación · Obtenido: {avgKnowledgePercent}%
                          </span>
                          <span className="text-[11px] text-[#6B7494] dark:text-[#9AA5C4]">
                            Porcentaje mínimo requerido configurado en los componentes de evaluación técnica
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 self-end sm:self-center">
                        {!hasKnowledge ? (
                          <span className="px-3 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            Pendiente de evaluación
                          </span>
                        ) : avgKnowledgePercent >= knowledgeMinApprovalScore ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 shadow-2xs">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Alcanzó el porcentaje pedido ({avgKnowledgePercent}% ≥ {knowledgeMinApprovalScore}%)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800 shadow-2xs">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                            <span>No alcanzó el porcentaje pedido ({avgKnowledgePercent}% &lt; {knowledgeMinApprovalScore}%)</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Alerta si la prueba de conocimientos fue reiniciada y tiene nueva oportunidad pendiente */}
                    {knowledgeResults.length === 0 && historyKnowledge.length > 0 && (
                      <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-3 shadow-xs">
                        <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 border border-amber-300/60 mt-0.5">
                          <RotateCw className="w-4 h-4 animate-spin" style={{ animationDuration: '4s' }} />
                        </div>
                        <div className="space-y-1 text-xs">
                          <h4 className="font-bold text-amber-950 dark:text-amber-100 flex items-center gap-2">
                            <span>Oportunidad de Evaluación Técnica Reiniciada</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200">
                              Pendiente de rendición
                            </span>
                          </h4>
                          <p className="leading-relaxed text-amber-800 dark:text-amber-300 text-[11px]">
                            El administrador otorgó una nueva oportunidad para que el postulante rinda la prueba técnica de conocimientos. La prueba se encuentra habilitada en su portal. Todos los datos de intentos anteriores se preservan íntegros en la base de datos y se pueden consultar en la pestaña <strong>Historial de Reinicios</strong>.
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveMainTab('HISTORIAL')}
                            className="inline-flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200 underline hover:text-amber-700 cursor-pointer pt-1"
                          >
                            <History className="w-3.5 h-3.5" />
                            <span>Ver resultados del intento anterior en Historial de Reinicios →</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Dictamen: RECOMENDADO o NO RECOMENDADO */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-[#182044] border border-[#DDE2EF] dark:border-[#2A3563] shadow-2xs">
                      <div>
                        <span className="text-[10px] font-bold text-[#6B7494] uppercase tracking-wider block">Dictamen de Evaluación Técnica</span>
                        <h3 className="text-xl sm:text-2xl font-black text-[#1F2A5E] dark:text-white flex items-center gap-2">
                          <span>Resultado:</span>
                          <span className={avgKnowledgePercent >= knowledgeMinApprovalScore ? 'text-[#2FA58B]' : avgKnowledgePercent >= (knowledgeMinApprovalScore - 15) ? 'text-amber-500' : 'text-rose-500'}>
                            {avgKnowledgePercent >= knowledgeMinApprovalScore ? 'RECOMENDADO' : avgKnowledgePercent >= (knowledgeMinApprovalScore - 15) ? 'RECOMENDADO CON OBSERVACIONES' : 'NO RECOMENDADO'}
                          </span>
                        </h3>
                      </div>
                      <div className={`px-4 py-1.5 rounded-full text-xs font-black border uppercase tracking-wider self-start sm:self-center ${
                        avgKnowledgePercent >= knowledgeMinApprovalScore ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300' :
                        avgKnowledgePercent >= (knowledgeMinApprovalScore - 15) ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300' :
                        'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                      }`}>
                        {avgKnowledgePercent >= knowledgeMinApprovalScore ? 'RECOMENDADO' : avgKnowledgePercent >= (knowledgeMinApprovalScore - 15) ? 'OBSERVADO' : 'NO RECOMENDADO'}
                      </div>
                    </div>

                    {/* Resumen general */}
                    <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider">Promedio General</p>
                        <p className="text-2xl font-black text-purple-700 dark:text-purple-200">{avgKnowledgeScore20} <span className="text-sm font-semibold text-purple-500">/ 20 pts</span></p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-slate-500">{knowledgeResults.length} cuestionario(s) completados</p>
                        <p className="text-xs font-bold text-purple-600">{avgKnowledgePercent}% de efectividad</p>
                      </div>
                    </div>

                    {/* Lista de cuestionarios */}
                    <div className="space-y-3">
                      {knowledgeResults.map((item, idx) => {
                        const score = Number(item.puntaje ?? 0);
                        const maxScore = Number(item.puntaje_maximo ?? 20);
                        const pct = Math.round((score / maxScore) * 100);
                        const isExpanded = expandedExamIndex === idx;
                        const reached = pct >= knowledgeMinApprovalScore;
                        const scoreColor = reached ? '#2FA58B' : pct >= 60 ? '#F59E0B' : '#EF4444';
                        return (
                          <div key={idx} className="rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] bg-white dark:bg-[#182044] p-4 sm:p-5 space-y-3 transition-all hover:border-[#6355A4]/40">
                            {/* Cabecera del cuestionario */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${scoreColor}20` }}>
                                  <FileText className="w-4 h-4" style={{ color: scoreColor }} />
                                </div>
                                <div className="min-w-0">
                                  <h4 className="text-sm font-bold text-[#161C3A] dark:text-white truncate">
                                    {item.tema || 'Cuestionario'}
                                  </h4>
                                  <p className="text-[10px] text-[#6B7494] mt-0.5">
                                    {item.aciertos ?? '—'}/{item.total_preguntas ?? (item.puntaje_maximo ?? '—')} aciertos · {new Date(item.completado_en).toLocaleDateString('es-PE')}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
                                {/* Insignia de criterio alcanzado / no alcanzado */}
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border flex items-center gap-1 ${
                                  reached
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                    : 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                                }`}>
                                  {reached ? (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Alcanzó el % pedido</span>
                                    </>
                                  ) : (
                                    <>
                                      <AlertTriangle className="w-3.5 h-3.5" />
                                      <span>No alcanzó el % pedido</span>
                                    </>
                                  )}
                                </span>

                                {/* Porcentaje numérico */}
                                <span className="text-base font-black px-2" style={{ color: scoreColor }}>
                                  {pct}%
                                </span>

                                <span className="text-xs font-semibold text-slate-500">
                                  ({score}/{maxScore} pts)
                                </span>

                                <button
                                  type="button"
                                  onClick={() => setExpandedExamIndex(isExpanded ? null : idx)}
                                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 cursor-pointer transition-colors"
                                  title={isExpanded ? 'Contraer detalle de preguntas' : 'Ver detalle de preguntas'}
                                >
                                  {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                                </button>
                              </div>
                            </div>

                            {/* Barra de progreso y umbral mínimo requerido */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] text-[#6B7494]">
                                <span>0%</span>
                                <span className="font-semibold text-slate-600 dark:text-slate-400">
                                  • Mínimo pedido: {knowledgeMinApprovalScore}%
                                </span>
                                <span>100%</span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                                <div 
                                  className="h-full rounded-full transition-all"
                                  style={{ 
                                    width: `${Math.min(100, pct)}%`,
                                    backgroundColor: reached ? '#10B981' : '#F59E0B'
                                  }}
                                />
                                <div 
                                  className="absolute top-0 bottom-0 w-0.5 bg-slate-900 dark:bg-white z-10 opacity-70"
                                  style={{ left: `${knowledgeMinApprovalScore}%` }}
                                  title={`Mínimo requerido: ${knowledgeMinApprovalScore}%`}
                                />
                              </div>
                            </div>

                            {/* Sub-fila de estado de la prueba */}
                            <div className="flex items-center justify-between text-[11px] text-[#6B7494] pt-1 border-t border-slate-100 dark:border-slate-800">
                              <div className="flex items-center gap-1.5 text-emerald-600 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Prueba completada</span>
                                <span className="text-slate-300 dark:text-slate-700">•</span>
                                <span className={reached ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'}>
                                  Criterio: {reached ? `✓ Alcanzó el porcentaje pedido (${pct}% ≥ ${knowledgeMinApprovalScore}%)` : `✗ No alcanzó el porcentaje pedido (${pct}% < ${knowledgeMinApprovalScore}%)`}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400">
                                Finalizado el {new Date(item.completado_en).toLocaleDateString('es-PE')}
                              </span>
                            </div>

                            {/* Desglose de preguntas si está expandido */}
                            {isExpanded && Array.isArray(item.respuestas) && item.respuestas.length > 0 && (
                              <div className="border-t border-[#DDE2EF] dark:border-[#2A3563] px-2 pt-3 space-y-2 max-h-64 overflow-y-auto">
                                {item.respuestas.map((r: any, ri: number) => (
                                  <div key={ri} className="flex items-start gap-2 text-[11px]">
                                    {r.esCorrecta
                                      ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                      : <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />}
                                    <div>
                                      <p className="text-slate-700 dark:text-slate-300 line-clamp-2">{r.enunciado}</p>
                                      <p className={`font-semibold mt-0.5 ${r.esCorrecta ? 'text-emerald-600' : 'text-rose-600'}`}>
                                        Resp: {r.respuestaSeleccionada || '—'}
                                      </p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {activeMainTab === 'DISC' && (
            <div className="space-y-6 animate-in fade-in">
              {loadingResults ? (
                <p className="text-xs text-slate-400 text-center py-8">Cargando resultados DISC...</p>
              ) : !hasDisc ? (
                <div className="text-center py-12 space-y-3 bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-8">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/20 text-amber-500 mx-auto flex items-center justify-center">
                    <HelpCircle className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-slate-800 dark:text-white">Prueba DISC Pendiente</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    El postulante aún no ha rendido la evaluación psicométrica de estilos conductuales DISC.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Encabezado con perfil DISC real del postulante */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 rounded-2xl bg-white dark:bg-[#182044] border border-[#DDE2EF] dark:border-[#2A3563] shadow-2xs">
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-[#6B7494] uppercase tracking-wider block">Perfil Conductual Evaluado</span>
                      <h3 className="text-xl sm:text-2xl font-black text-[#1F2A5E] dark:text-white">
                        Resultado: <span className="text-[#84CC16]">{discResult.perfil_dominante || 'Dominante'}</span>
                      </h3>
                      <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4]">
                        Estilo de toma de decisiones, ritmo de trabajo y respuesta bajo presión
                      </p>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-[#6B7494]">
                      <span className="flex items-center gap-1 font-medium bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <Calendar className="w-3.5 h-3.5 text-[#5844D8]" />
                        <span>Evaluado: {new Date(discResult.completado_en || Date.now()).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                      </span>
                    </div>
                  </div>

                  {/* 4 Tarjetas de Puntos D, I, S, C Reales */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { letter: 'D', label: 'Dominancia', val: discResult.conteo_d ?? 0, color: '#DC2626', desc: 'Metas, firmeza y resolución' },
                      { letter: 'I', label: 'Influencia', val: discResult.conteo_i ?? 0, color: '#EA580C', desc: 'Comunicación y persuasión' },
                      { letter: 'S', label: 'Estabilidad', val: discResult.conteo_s ?? 0, color: '#16A34A', desc: 'Paciencia y lealtad' },
                      { letter: 'C', label: 'Cumplimiento', val: discResult.conteo_c ?? 0, color: '#2563EB', desc: 'Análisis y apego a normas' }
                    ].map(({ letter, label, val, color, desc }) => (
                      <div key={letter} className="rounded-2xl p-4 text-center border border-[#DDE2EF] dark:border-[#2A3563] bg-white dark:bg-[#182044] shadow-2xs space-y-1">
                        <div className="text-2xl font-black" style={{ color }}>{letter}</div>
                        <div className="text-2xl font-black text-slate-800 dark:text-white">{val} pts</div>
                        <div className="text-xs font-bold text-slate-700 dark:text-slate-200">{label}</div>
                        <div className="text-[10px] text-slate-400">{desc}</div>
                      </div>
                    ))}
                  </div>

                  {/* RUEDA DISC INTERACTIVA CON PIN DEL POSTULANTE */}
                  <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-6 shadow-2xs flex flex-col items-center justify-center">
                    <div className="relative w-80 h-80 sm:w-96 sm:h-96 flex items-center justify-center">
                      
                      {/* Ejes Cardinales */}
                      <span className="absolute top-0 text-xs font-bold text-[#6B7494]">Extrovertido</span>
                      <span className="absolute bottom-0 text-xs font-bold text-[#6B7494]">Introvertido</span>
                      <span className="absolute left-0 text-xs font-bold text-[#6B7494]">Tareas</span>
                      <span className="absolute right-0 text-xs font-bold text-[#6B7494]">Personas</span>

                      {/* Vértices */}
                      <span className="absolute top-6 left-6 text-[11px] font-semibold text-[#9AA5C4] -rotate-45">Dominante</span>
                      <span className="absolute top-6 right-6 text-[11px] font-semibold text-[#9AA5C4] rotate-45">Influyente</span>
                      <span className="absolute bottom-6 right-6 text-[11px] font-semibold text-[#9AA5C4] -rotate-45">Servicial</span>
                      <span className="absolute bottom-6 left-6 text-[11px] font-semibold text-[#9AA5C4] rotate-45">Cumplido</span>

                      {/* SVG Rueda Circular DISC */}
                      <svg viewBox="0 0 300 300" className="w-64 h-64 sm:w-72 sm:h-72">
                        <defs>
                          <filter id="shadowDiscActual" x="-10%" y="-10%" width="120%" height="120%">
                            <feDropShadow dx="0" dy="1" stdDeviation="1.5" floodOpacity="0.15" />
                          </filter>
                        </defs>

                        {/* Círculos base */}
                        <circle cx="150" cy="150" r="130" fill="#FAFAFA" stroke="#E2E8F0" strokeWidth="1.5" />
                        <circle cx="150" cy="150" r="85" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
                        <circle cx="150" cy="150" r="40" fill="#FAFAFA" stroke="#E2E8F0" strokeWidth="1" />

                        {/* 16 Líneas divisorias */}
                        {Array.from({ length: 16 }).map((_, i) => {
                          const angle = (i * 360) / 16;
                          const rad = (angle * Math.PI) / 180;
                          const x2 = 150 + 130 * Math.cos(rad);
                          const y2 = 150 + 130 * Math.sin(rad);
                          return (
                            <line
                              key={i}
                              x1="150"
                              y1="150"
                              x2={x2}
                              y2={y2}
                              stroke="#E2E8F0"
                              strokeWidth="1.2"
                            />
                          );
                        })}

                        {/* Sector resaltado según perfil dominante */}
                        {String(discResult.perfil_dominante).includes('D') ? (
                          <path
                            d="M 150 150 L 150 20 A 130 130 0 0 1 200 29 Z"
                            fill="#DC2626"
                            opacity="0.85"
                          />
                        ) : String(discResult.perfil_dominante).includes('I') ? (
                          <path
                            d="M 150 150 L 270 150 A 130 130 0 0 1 261 199 Z"
                            fill="#EA580C"
                            opacity="0.85"
                          />
                        ) : String(discResult.perfil_dominante).includes('C') ? (
                          <path
                            d="M 150 150 L 30 150 A 130 130 0 0 1 39 199 Z"
                            fill="#2563EB"
                            opacity="0.85"
                          />
                        ) : (
                          <path
                            d="M 150 150 L 150 280 A 130 130 0 0 1 200 271 Z"
                            fill="#16A34A"
                            opacity="0.85"
                          />
                        )}

                        {/* Sectores etiquetas */}
                        <text x="145" y="45" fontSize="9" fontWeight="bold" fill="#DC2626">D</text>
                        <text x="175" y="55" fontSize="8" fontWeight="bold" fill="#EA580C">Di</text>
                        <text x="205" y="75" fontSize="8" fontWeight="bold" fill="#D97706">DI</text>
                        <text x="225" y="105" fontSize="8" fontWeight="bold" fill="#CA8A04">Id</text>
                        <text x="240" y="135" fontSize="9" fontWeight="bold" fill="#EAB308">I</text>
                        <text x="235" y="165" fontSize="8" fontWeight="bold" fill="#84CC16">Is</text>
                        <text x="230" y="185" fontSize="9" fontWeight="900" fill="#16A34A">IS</text>
                        <text x="205" y="225" fontSize="8" fontWeight="bold" fill="#16A34A">Si</text>
                        <text x="175" y="245" fontSize="9" fontWeight="bold" fill="#10B981">S</text>
                        <text x="140" y="250" fontSize="8" fontWeight="bold" fill="#0D9488">Sc</text>
                        <text x="105" y="240" fontSize="8" fontWeight="bold" fill="#0D9488">SC</text>
                        <text x="75" y="220" fontSize="8" fontWeight="bold" fill="#0284C7">Cs</text>
                        <text x="55" y="190" fontSize="9" fontWeight="bold" fill="#2563EB">C</text>
                        <text x="50" y="155" fontSize="8" fontWeight="bold" fill="#4F46E5">Cd</text>
                        <text x="60" y="125" fontSize="8" fontWeight="bold" fill="#7C3AED">CD</text>
                        <text x="80" y="95" fontSize="8" fontWeight="bold" fill="#9333EA">Dc</text>

                        {/* Pin del postulante posicionado según resultados reales */}
                        {(() => {
                          // Coordenadas calculadas según el perfil dominante
                          const isD = String(discResult.perfil_dominante).includes('D');
                          const isI = String(discResult.perfil_dominante).includes('I');
                          const isC = String(discResult.perfil_dominante).includes('C');
                          const pinX = isD ? (isI ? 185 : 155) : (isC ? 80 : 195);
                          const pinY = isD ? 75 : (isC ? 175 : 160);
                          return (
                            <g transform={`translate(${pinX}, ${pinY})`}>
                              <circle cx="0" cy="0" r="14" fill="#1F2A5E" stroke="#FFFFFF" strokeWidth="2" filter="url(#shadowDiscActual)" />
                              <text x="0" y="4" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#FFFFFF">{initials}</text>
                            </g>
                          );
                        })()}
                      </svg>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeMainTab === 'COMPETENCIAS' && (
            <div className="space-y-5 animate-in fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-[#1F2A5E] dark:text-white">
                    Evaluación de Competencias Laborales
                  </h3>
                  <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4]">
                    Competencias requeridas por el perfil y resultados psicométricos del postulante
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7494] dark:text-[#9AA5C4] shrink-0">
                  <span className="px-2.5 py-1 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-300 font-extrabold">
                    Total Competencias: {totalCompetencyPercent}%
                  </span>
                  <span>
                    <strong className="text-[#1F2A5E] dark:text-white">{completedComps.length}</strong> de {activeCompetenciesData.length} evaluadas
                  </span>
                </div>
              </div>

              {/* Banner informativo de Criterio de Aprobación configurado en el Perfil */}
              <div className="p-3.5 rounded-2xl bg-white dark:bg-[#151D3F] border border-[#DDE2EF] dark:border-[#2A3563] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
                    <Percent className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#1F2A5E] dark:text-white block">
                      Criterio del Perfil: Mínimo {minApprovalScore}% para Aprobación · Obtenido: {totalCompetencyPercent}%
                    </span>
                    <span className="text-[11px] text-[#6B7494] dark:text-[#9AA5C4]">
                      Porcentaje total de todas las competencias elegidas para evaluar en el perfil
                    </span>
                  </div>
                </div>

                <div className="shrink-0 self-end sm:self-center">
                  {completedComps.length === 0 ? (
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      Pendiente de evaluación
                    </span>
                  ) : totalCompetencyPercent >= minApprovalScore ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 shadow-2xs">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Alcanzó el porcentaje pedido ({totalCompetencyPercent}% ≥ {minApprovalScore}%)</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800 shadow-2xs">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                      <span>No alcanzó el porcentaje pedido ({totalCompetencyPercent}% &lt; {minApprovalScore}%)</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Alerta si la prueba fue reiniciada y tiene nueva oportunidad pendiente */}
              {competencyResults.length === 0 && historyCompetencies.length > 0 && (
                <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-3 shadow-xs">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 border border-amber-300/60 mt-0.5">
                    <RotateCw className="w-4 h-4 animate-spin" style={{ animationDuration: '4s' }} />
                  </div>
                  <div className="space-y-1 text-xs">
                    <h4 className="font-bold text-amber-950 dark:text-amber-100 flex items-center gap-2">
                      <span>Oportunidad de Evaluación Reiniciada</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200">
                        Pendiente de rendición
                      </span>
                    </h4>
                    <p className="leading-relaxed text-amber-800 dark:text-amber-300 text-[11px]">
                      El administrador otorgó una nueva oportunidad para que el postulante rinda la prueba de competencias. La prueba se encuentra habilitada en su portal. Todos los datos de intentos anteriores se preservan íntegros en la base de datos y se pueden consultar en la pestaña <strong>Historial de Reinicios</strong>.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveMainTab('HISTORIAL')}
                      className="inline-flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200 underline hover:text-amber-700 cursor-pointer pt-1"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>Ver resultados del intento anterior en Historial de Reinicios →</span>
                    </button>
                  </div>
                </div>
              )}

              {activeCompetenciesData.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                  No se han configurado competencias activas para este perfil.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {activeCompetenciesData.map((c, i) => (
                    <div 
                      key={i} 
                      className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#151D3F] border border-[#DDE2EF] dark:border-[#2A3563] space-y-2.5 transition-all hover:border-[#6355A4]/40"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span 
                            className="w-2.5 h-2.5 rounded-full shrink-0" 
                            style={{ 
                              backgroundColor: c.isCompleted 
                                ? (c.score >= minApprovalScore ? '#10B981' : '#F59E0B') 
                                : '#94A3B8' 
                            }} 
                          />
                          <h4 className="text-sm font-bold text-[#161C3A] dark:text-white truncate">
                            {c.name}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
                          {c.isCompleted ? (
                            <>
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                {c.level}
                              </span>

                              {/* Insignia clara de si alcanzó o no el porcentaje pedido */}
                              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border flex items-center gap-1 ${
                                c.score >= minApprovalScore
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                  : 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                              }`}>
                                {c.score >= minApprovalScore ? (
                                  <>
                                    <Check className="w-3 h-3 stroke-[2.5]" />
                                    <span>Alcanzó el porcentaje pedido</span>
                                  </>
                                ) : (
                                  <>
                                    <AlertTriangle className="w-3 h-3 text-rose-600" />
                                    <span>No alcanzó el porcentaje pedido</span>
                                  </>
                                )}
                              </span>

                              <span className={`text-base sm:text-lg font-black ${
                                c.score >= minApprovalScore ? 'text-[#2FA58B]' : 'text-amber-600 dark:text-amber-400'
                              }`}>
                                {c.score}%
                              </span>
                            </>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                              Pendiente de rendir
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Barra de progreso visual con marca del porcentaje mínimo exigido */}
                      <div className="space-y-1">
                        <div className="relative w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div 
                            className="h-full rounded-full transition-all duration-500" 
                            style={{ 
                              width: `${c.isCompleted ? c.score : 0}%`,
                              backgroundColor: c.score >= minApprovalScore ? '#2FA58B' : '#F59E0B'
                            }} 
                          />
                        </div>
                        <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-400">
                          <span>0%</span>
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Mínimo pedido: {minApprovalScore}%
                          </span>
                          <span>100%</span>
                        </div>
                      </div>

                      {/* Descripción conductual oficial */}
                      <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4] leading-relaxed">
                        {c.desc}
                      </p>

                      {/* Detalle si fue completado */}
                      {c.isCompleted && (
                        <div className="pt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200/60 dark:border-slate-800/60">
                          <span className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Prueba completada</span>
                          </span>

                          <span className="font-semibold">
                            • Criterio: {c.score >= minApprovalScore ? (
                              <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                                ✓ Alcanzó el porcentaje pedido ({c.score}% ≥ {minApprovalScore}%)
                              </span>
                            ) : (
                              <span className="text-rose-600 dark:text-rose-400 font-bold">
                                ✕ No alcanzó el porcentaje pedido ({c.score}% &lt; {minApprovalScore}%)
                              </span>
                            )}
                          </span>

                          {c.tiempoSegundos && (
                            <span>• Tiempo empleado: {Math.floor(c.tiempoSegundos / 60)}m {c.tiempoSegundos % 60}s</span>
                          )}
                          {c.completadoEn && (
                            <span>• Finalizado el {new Date(c.completadoEn).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

            </div>
          )}

          {/* ========================================================================= */}
          {/* APARTADO EXCLUSIVO: HISTORIAL DE REINICIOS DE COMPETENCIAS Y CONOCIMIENTOS */}
          {/* ========================================================================= */}
          {activeMainTab === 'HISTORIAL' && (
            <div className="space-y-6 animate-in fade-in">
              {/* Encabezado Principal del Historial */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 rounded-2xl bg-white dark:bg-[#182044] border border-[#DDE2EF] dark:border-[#2A3563] shadow-2xs">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    <History className="w-3.5 h-3.5 text-amber-600" />
                    <span>Registro Inmutable de Reinicios</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-[#1F2A5E] dark:text-white">
                    Historial de Pruebas Reiniciadas
                  </h3>
                  <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4]">
                    Trazabilidad de resultados obtenidos en intentos previos cuando se otorgó una nueva oportunidad al postulante.
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                  <span className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5 shadow-2xs">
                    <RotateCw className="w-3.5 h-3.5 text-amber-600" />
                    <span>{retryCount} reinicio{retryCount === 1 ? '' : 's'} registrado{retryCount === 1 ? '' : 's'}</span>
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-2xs">
                    {totalHistoricalResetsCount} intento{totalHistoricalResetsCount === 1 ? '' : 's'} archivado{totalHistoricalResetsCount === 1 ? '' : 's'}
                  </span>
                </div>
              </div>

              {/* Banner de Seguridad y Trazabilidad */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#151D3F] border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                <span className="text-[11.5px] leading-relaxed">
                  <strong>Información Protegida:</strong> Ningún registro se elimina al reiniciar una prueba. Los resultados anteriores se preservan íntegros en Supabase para fines de auditoría y comparativa histórica de selección.
                </span>
              </div>

              {/* 1. SECCIÓN: HISTORIAL DE COMPETENCIAS LABORALES */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#DDE2EF] dark:border-[#2A3563] pb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold text-xs">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <h4 className="text-sm font-bold text-[#161C3A] dark:text-white">
                      Histórico de Competencias Laborales ({historyCompetencies.length})
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">
                    {previousCompetencyAttempts.length} intento{previousCompetencyAttempts.length === 1 ? '' : 's'} reiniciado{previousCompetencyAttempts.length === 1 ? '' : 's'}
                  </span>
                </div>

                {historyCompetencies.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                    No hay registros de competencias en el historial.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {historyCompetencies.map((hItem, hIdx) => {
                      const isCurrentActive = competencyResults.some(cr => 
                        (cr.id && cr.id === hItem.id) || 
                        ((cr.completadoEn || cr.completado_en) === (hItem.completadoEn || hItem.completado_en))
                      );
                      const hScore = Number(hItem.puntaje ?? 0);
                      const passed = hScore >= minApprovalScore;
                      const cTime = hItem.tiempo_segundos || hItem.tiempoSegundos;
                      const dateStr = hItem.completadoEn || hItem.completado_en;

                      return (
                        <div 
                          key={hIdx}
                          className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors shadow-2xs ${
                            isCurrentActive 
                              ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/50' 
                              : 'bg-white dark:bg-[#151D3F] border-[#DDE2EF] dark:border-[#2A3563]'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white text-sm">
                                {hItem.competencia}
                              </span>
                              {isCurrentActive ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/40">
                                  ✓ Oportunidad Actual
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/40 flex items-center gap-1">
                                  <RotateCw className="w-2.5 h-2.5" />
                                  <span>Intento Previo #{historyCompetencies.length - hIdx} (Reiniciado)</span>
                                </span>
                              )}
                              <span className="text-slate-500 text-[11px]">
                                • Nivel: <strong className="text-slate-700 dark:text-slate-300">{hItem.nivel || 'En Desarrollo'}</strong>
                              </span>
                            </div>

                            <div className="flex items-center gap-3 text-[11px] text-slate-400">
                              {dateStr && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  <span>Rendido: {new Date(dateStr).toLocaleString('es-PE')}</span>
                                </span>
                              )}
                              {cTime != null && (
                                <span>Tiempo: {Math.floor(cTime / 60)}m {cTime % 60}s</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              passed 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                                : 'bg-rose-50 text-rose-700 border-rose-300'
                            }`}>
                              {passed ? 'Alcanzó el % pedido' : 'No alcanzó el %'}
                            </span>
                            <span className={`font-black text-base ${passed ? 'text-emerald-600' : 'text-amber-600'}`}>
                              {hScore}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2. SECCIÓN: HISTORIAL DE PRUEBAS DE CONOCIMIENTO */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between border-b border-[#DDE2EF] dark:border-[#2A3563] pb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold text-xs">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <h4 className="text-sm font-bold text-[#161C3A] dark:text-white">
                      Histórico de Pruebas de Conocimiento ({historyKnowledge.length})
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">
                    {previousKnowledgeAttempts.length} intento{previousKnowledgeAttempts.length === 1 ? '' : 's'} reiniciado{previousKnowledgeAttempts.length === 1 ? '' : 's'}
                  </span>
                </div>

                {historyKnowledge.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                    No hay registros de conocimientos en el historial.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {historyKnowledge.map((hItem, hIdx) => {
                      const isCurrentActive = knowledgeResults.some(kr => 
                        (kr.id && kr.id === hItem.id) || 
                        ((kr.completado_en || kr.completadoEn) === (hItem.completado_en || hItem.completadoEn))
                      );
                      const sc = Number(hItem.puntaje ?? 0);
                      const mx = Number(hItem.puntaje_maximo || 20);
                      const pct = Math.round((sc / mx) * 100);
                      const dateStr = hItem.completado_en || hItem.completadoEn;
                      const cTime = hItem.tiempo_empleado_segundos || hItem.tiempoSegundos;

                      return (
                        <div 
                          key={hIdx}
                          className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors shadow-2xs ${
                            isCurrentActive 
                              ? 'bg-purple-50/40 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800/50' 
                              : 'bg-white dark:bg-[#151D3F] border-[#DDE2EF] dark:border-[#2A3563]'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white text-sm">
                                {hItem.tema}
                              </span>
                              {isCurrentActive ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/40">
                                  ✓ Oportunidad Actual
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/40 flex items-center gap-1">
                                  <RotateCw className="w-2.5 h-2.5" />
                                  <span>Intento Previo #{historyKnowledge.length - hIdx} (Reiniciado)</span>
                                </span>
                              )}
                              <span className="text-slate-500 text-[11px]">
                                • Dificultad: <strong className="text-slate-700 dark:text-slate-300">{hItem.dificultad || 'Media'}</strong>
                              </span>
                            </div>

                            <div className="flex items-center gap-3 text-[11px] text-slate-400">
                              {dateStr && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  <span>Rendido: {new Date(dateStr).toLocaleString('es-PE')}</span>
                                </span>
                              )}
                              <span>Aciertos: {hItem.aciertos ?? 0} · Errores: {hItem.errores ?? 0}</span>
                              {cTime != null && (
                                <span>Tiempo: {Math.floor(cTime / 60)}m {cTime % 60}s</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                            <span className="text-slate-500 font-semibold text-xs">
                              {sc}/{mx} pts
                            </span>
                            <span className="font-black text-base text-purple-600">
                              {pct}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. SECCIÓN: HISTORIAL DE PERFIL CONDUCTUAL DISC */}
              {historyDisc.length > 1 && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between border-b border-[#DDE2EF] dark:border-[#2A3563] pb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-lime-50 dark:bg-lime-950 text-lime-600 dark:text-lime-400 flex items-center justify-center font-bold text-xs">
                        <Activity className="w-4 h-4" />
                      </div>
                      <h4 className="text-sm font-bold text-[#161C3A] dark:text-white">
                        Histórico de Perfil Conductual DISC ({historyDisc.length})
                      </h4>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {historyDisc.map((hItem, hIdx) => {
                      const isCurrentActive = discResult && (
                        (discResult.id && discResult.id === hItem.id) ||
                        ((discResult.completado_en || discResult.completadoEn) === (hItem.completado_en || hItem.completadoEn))
                      );
                      const dateStr = hItem.completado_en || hItem.completadoEn;

                      return (
                        <div 
                          key={hIdx}
                          className="p-3.5 rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] bg-white dark:bg-[#151D3F] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white text-sm">
                                {hItem.perfil_dominante || 'DISC'}
                              </span>
                              {isCurrentActive ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/40">
                                  ✓ Oportunidad Actual
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/40">
                                  Intento Previo (Reiniciado)
                                </span>
                              )}
                              <span className="text-slate-500 text-[11px]">
                                (D:{hItem.conteo_d ?? 0} · I:{hItem.conteo_i ?? 0} · S:{hItem.conteo_s ?? 0} · C:{hItem.conteo_c ?? 0})
                              </span>
                            </div>
                            {dateStr && (
                              <div className="text-[11px] text-slate-400">
                                Rendido el {new Date(dateStr).toLocaleString('es-PE')}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>

      </div>

      {/* BOTÓN FLOTANTE LATERAL DERECHO: "💬 COMENTARIOS" */}
      <button
        type="button"
        onClick={() => setShowCommentsDrawer(!showCommentsDrawer)}
        className="fixed right-0 top-1/2 -translate-y-1/2 z-40 bg-white dark:bg-[#182044] border-l border-y border-[#DDE2EF] dark:border-[#2A3563] text-[#5844D8] px-2 py-4 rounded-l-2xl shadow-xl flex items-center gap-1.5 text-xs font-bold cursor-pointer hover:bg-slate-50 select-none writing-vertical [writing-mode:vertical-lr]"
        style={{ writingMode: 'vertical-rl' }}
      >
        <MessageCircle className="w-3.5 h-3.5 -rotate-90 inline" />
        <span className="rotate-180">Comentarios</span>
      </button>

      {/* MODAL: INVITAR A OTRO PROCESO */}
      {showInviteOtherProcessModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] shadow-2xl max-w-md w-full p-5 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#161C3A] dark:text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-[#5844D8]" />
                <span>Invitar a otro proceso</span>
              </h3>
              <button 
                onClick={() => setShowInviteOtherProcessModal(false)}
                className="p-1 text-[#6B7494] hover:text-[#161C3A] rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#6B7494]">
              Selecciona el proceso de selección de GEA al cual deseas transferir o convocar a <strong>{candidate.fullName}</strong>:
            </p>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {availableProcesses.map(p => (
                <div
                  key={p.id}
                  onClick={() => setSelectedTargetProcessId(p.id)}
                  className={`p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                    selectedTargetProcessId === p.id
                      ? 'border-[#5844D8] bg-[#EEF2FF] dark:bg-[#5844D8]/10 text-[#1F2A5E] font-bold'
                      : 'border-[#DDE2EF] dark:border-[#2A3563] hover:bg-slate-50 dark:hover:bg-white/5 text-[#6B7494]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#161C3A] dark:text-white">{p.title}</span>
                    {selectedTargetProcessId === p.id && <Check className="w-4 h-4 text-[#5844D8]" />}
                  </div>
                  <span className="text-[11px] block mt-1">{p.targetPosition}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowInviteOtherProcessModal(false)}
                className="flex-1 py-2 rounded-xl border border-[#DDE2EF] text-xs font-bold text-[#6B7494] hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!selectedTargetProcessId) {
                    showToast('Por favor selecciona un proceso de destino');
                    return;
                  }
                  if (onInviteToProcess) onInviteToProcess(candidate.id, selectedTargetProcessId);
                  setShowInviteOtherProcessModal(false);
                  showToast(`✓ ${candidate.fullName} ha sido invitado exitosamente al nuevo proceso`);
                }}
                className="flex-1 py-2 rounded-xl bg-[#5844D8] text-white text-xs font-bold hover:bg-[#4837BA] cursor-pointer"
              >
                Confirmar invitación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER LATERAL: COMPARACIÓN DE PERFILES */}
      {showProfileComparisonDrawer && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-[#182044] h-full shadow-2xl flex flex-col border-l border-[#DDE2EF] dark:border-[#2A3563] animate-in slide-in-from-right duration-200">
            
            <div className="p-4 sm:p-5 border-b border-[#DDE2EF] dark:border-[#2A3563] flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#1F2A5E] dark:text-white">
                Comparación de perfiles
              </h3>
              <button
                type="button"
                onClick={() => setShowProfileComparisonDrawer(false)}
                className="p-1 rounded-full text-[#6B7494] hover:text-[#161C3A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              
              {/* 1. GRÁFICO: PERFIL PROFESIONAL */}
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#6B7494]">
                  <span>💼 Perfil Profesional</span>
                </div>

                <div className="h-44 w-full bg-[#FAFAFA] dark:bg-[#151D3F] rounded-xl p-3 relative">
                  <svg viewBox="0 0 200 120" className="w-full h-full overflow-visible">
                    {[1, 3, 5, 7, 9].map(val => (
                      <line
                        key={val}
                        x1="20"
                        y1={120 - val * 11}
                        x2="190"
                        y2={120 - val * 11}
                        stroke="#E2E8F0"
                        strokeWidth="0.8"
                      />
                    ))}

                    <polyline
                      fill="none"
                      stroke="#5844D8"
                      strokeWidth="2.5"
                      points="35,76 85,54 135,54 185,87"
                    />

                    {[
                      { x: 35, y: 76, val: 4, label: 'D' },
                      { x: 85, y: 54, val: 6, label: 'I' },
                      { x: 135, y: 54, val: 6, label: 'S' },
                      { x: 185, y: 87, val: 3, label: 'C' }
                    ].map((pt, i) => (
                      <g key={i}>
                        <circle cx={pt.x} cy={pt.y} r="4" fill="#FFFFFF" stroke="#5844D8" strokeWidth="2.5" />
                        <text x={pt.x} y="115" fontSize="8" fontWeight="bold" textAnchor="middle" fill="#6B7494">
                          {pt.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              </div>

              {/* 2. GRÁFICO: PERFIL RELACIONAL */}
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#6B7494]">
                  <span>👥 Perfil Relacional</span>
                </div>

                <div className="h-32 w-full bg-[#FAFAFA] dark:bg-[#151D3F] rounded-xl p-3 relative">
                  <svg viewBox="0 0 200 80" className="w-full h-full overflow-visible">
                    <polyline
                      fill="none"
                      stroke="#E11D48"
                      strokeWidth="2.5"
                      points="35,60 85,30 135,45 185,55"
                    />
                    <circle cx="35" cy="60" r="3.5" fill="#FFFFFF" stroke="#E11D48" strokeWidth="2" />
                    <circle cx="85" cy="30" r="3.5" fill="#FFFFFF" stroke="#E11D48" strokeWidth="2" />
                    <circle cx="135" cy="45" r="3.5" fill="#FFFFFF" stroke="#E11D48" strokeWidth="2" />
                    <circle cx="185" cy="55" r="3.5" fill="#FFFFFF" stroke="#E11D48" strokeWidth="2" />
                  </svg>
                </div>
              </div>

              {/* 3. SIMILITUD */}
              <div className="pt-2 border-t border-[#DDE2EF]/60 space-y-3">
                <h4 className="text-xs font-bold text-[#161C3A] dark:text-white">
                  Similitud
                </h4>
                <p className="text-[11px] text-[#6B7494] leading-relaxed">
                  Representa la similitud de cómo se describe a sí mismo y cómo lo describen los compañeros.
                </p>

                <div className="flex items-center gap-4 pt-1">
                  <div className="relative w-24 h-14 flex items-end justify-center">
                    <svg viewBox="0 0 100 50" className="w-full h-full">
                      <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#E2E8F0" strokeWidth="12" />
                      <path d="M 10 50 A 40 40 0 0 1 85 20" fill="none" stroke="#9370DB" strokeWidth="12" strokeLinecap="round" />
                    </svg>
                    <span className="absolute bottom-0 text-xs font-black text-[#1F2A5E] dark:text-white">
                      8.5 / 10
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-[#161C3A] dark:text-white block">
                      Similitud alta
                    </span>
                    <span className="text-[11px] text-[#6B7494] block">
                      Alta probabilidad de que las percepciones sean similares.
                    </span>
                  </div>
                </div>
              </div>

              {/* 4. ORIENTACIÓN DE LA ENERGÍA */}
              <div className="pt-2 border-t border-[#DDE2EF]/60 space-y-2">
                <h4 className="text-xs font-bold text-[#161C3A] dark:text-white">
                  Orientación de la energía
                </h4>
                <div className="flex justify-between text-[11px] text-[#6B7494] font-medium pt-1">
                  <span>Activo ❓</span>
                  <span>Reflexivo ❓</span>
                </div>

                <div className="relative h-7 bg-[#FAFAFA] dark:bg-[#151D3F] rounded-lg border border-slate-100 flex items-center">
                  <div className="w-full flex justify-between px-1 text-[9px] text-slate-400">
                    <span>5</span><span>4</span><span>3</span><span>2</span><span>1</span>
                    <span className="font-bold">0</span>
                    <span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
                  </div>

                  <div className="absolute left-[40%] top-1 h-2 rounded bg-[#5844D8] w-[10%]" />
                  <div className="absolute left-[50%] top-4 h-2 rounded bg-[#E11D48] w-[18%]" />
                </div>
              </div>

              {/* 5. ORIENTACIÓN AL TRABAJO */}
              <div className="pt-2 border-t border-[#DDE2EF]/60 space-y-2">
                <h4 className="text-xs font-bold text-[#161C3A] dark:text-white">
                  Orientación al trabajo
                </h4>
                <div className="flex justify-between text-[11px] text-[#6B7494] font-medium pt-1">
                  <span>Orientado a las tareas ❓</span>
                  <span>Orientado a las personas ❓</span>
                </div>

                <div className="relative h-7 bg-[#FAFAFA] dark:bg-[#151D3F] rounded-lg border border-slate-100 flex items-center">
                  <div className="w-full flex justify-between px-1 text-[9px] text-slate-400">
                    <span>5</span><span>4</span><span>3</span><span>2</span><span>1</span>
                    <span className="font-bold">0</span>
                    <span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
                  </div>

                  <div className="absolute left-[50%] top-1 h-2 rounded bg-[#5844D8] w-[28%]" />
                  <div className="absolute left-[50%] top-4 h-2 rounded bg-[#E11D48] w-[18%]" />
                </div>
              </div>

              {/* 6. RELACIÓN CON EL EQUIPO */}
              <div className="pt-2 border-t border-[#DDE2EF]/60 space-y-2">
                <h4 className="text-xs font-bold text-[#161C3A] dark:text-white">
                  Relación con el equipo
                </h4>
                <div className="flex justify-between text-[11px] text-[#6B7494] font-medium pt-1">
                  <span>Influyente ❓</span>
                  <span>Apoyador ❓</span>
                </div>

                <div className="relative h-7 bg-[#FAFAFA] dark:bg-[#151D3F] rounded-lg border border-slate-100 flex items-center">
                  <div className="w-full flex justify-between px-1 text-[9px] text-slate-400">
                    <span>5</span><span>4</span><span>3</span><span>2</span><span>1</span>
                    <span className="font-bold">0</span>
                    <span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
                  </div>

                  <div className="absolute left-[50%] top-2.5 h-2 rounded bg-[#E11D48] w-[12%]" />
                </div>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* DRAWER: COMENTARIOS Y NOTAS */}
      {showCommentsDrawer && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in">
          <div className="w-full max-w-sm bg-white dark:bg-[#182044] h-full shadow-2xl flex flex-col border-l border-[#DDE2EF] dark:border-[#2A3563] animate-in slide-in-from-right duration-200">
            <div className="p-4 border-b border-[#DDE2EF] dark:border-[#2A3563] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#161C3A] dark:text-white flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-[#5844D8]" />
                <span>Comentarios & Notas</span>
              </h3>
              <button onClick={() => setShowCommentsDrawer(false)} className="p-1 text-[#6B7494]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 space-y-4 overflow-y-auto text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#151D3F] border border-slate-200 space-y-1">
                <span className="font-bold text-[#161C3A] dark:text-white">
                  {AuthStorage.getSession()?.fullName || 'Luis Zapata'} (Reclutador):
                </span>
                <p className="text-[#6B7494]">Postulante con excelente calidez y dicción telefónica. Apto para el cierre en campaña Claro.</p>
                <span className="text-[10px] text-slate-400">10/10/2026 16:47 PM</span>
              </div>
            </div>

            <div className="p-3 border-t border-[#DDE2EF] flex gap-2">
              <input
                type="text"
                placeholder="Escribe un comentario..."
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 outline-none"
              />
              <button 
                type="button" 
                onClick={() => showToast('Comentario registrado')}
                className="p-2 rounded-xl bg-[#5844D8] text-white"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

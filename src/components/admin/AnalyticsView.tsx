import React, { useState, useMemo, useEffect } from 'react';
import { Candidate, EvaluationTest } from '../../types';
import { CandidateDataService } from '../../services/candidateDataService';
import { ProcessDataService } from '../../services/processDataService';
import {
  Rocket,
  Calendar,
  Users,
  User,
  UserX,
  Clock,
  Target,
  Smile,
  Meh,
  Frown,
  Star,
  Search,
  ChevronDown,
  SlidersHorizontal,
  RefreshCw,
  IdCard
} from 'lucide-react';

interface AnalyticsViewProps {
  candidates: Candidate[];
  tests: EvaluationTest[];
  onOpenReport: (candidate: Candidate) => void;
  onSelectCandidate: (candidate: Candidate) => void;
  onViewProcess?: (test: EvaluationTest) => void;
}

/** Parsea fechas ISO o DD/MM/YYYY de forma segura devolviendo timestamp en ms o null */
function parseSafeTimestamp(raw?: string | null): number | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s || s.toLowerCase() === 'hoy') return null;

  // Formato DD/MM/YYYY
  const ddmmyyyy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyy) {
    const day = Number(ddmmyyyy[1]);
    const month = Number(ddmmyyyy[2]) - 1;
    const year = Number(ddmmyyyy[3]);
    const d = new Date(year, month, day);
    return isNaN(d.getTime()) ? null : d.getTime();
  }

  const parsed = new Date(s).getTime();
  return isNaN(parsed) ? null : parsed;
}

/** Extrae el puntaje numérico real del candidato */
function getCandidateScore(c: Candidate): number {
  const fromScores = Number(c.scores?.overall || 0);
  const fromPuntaje = Number((c as any).puntaje || 0);
  return Math.max(fromScores, fromPuntaje);
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  candidates,
  tests,
  onOpenReport: _onOpenReport,
  onSelectCandidate: _onSelectCandidate,
  onViewProcess
}) => {
  // Estado en vivo sincronizado desde Supabase para reflejar siempre el balance real
  const [liveCandidates, setLiveCandidates] = useState<Candidate[]>(candidates || []);
  const [liveProcesses, setLiveProcesses] = useState<EvaluationTest[]>(tests || []);

  useEffect(() => {
    if (candidates && candidates.length > 0) {
      setLiveCandidates(candidates);
    }
  }, [candidates]);

  useEffect(() => {
    if (tests && tests.length > 0) {
      setLiveProcesses(tests);
    }
  }, [tests]);

  useEffect(() => {
    let isMounted = true;
    const syncRealData = async () => {
      try {
        const [freshCands, freshProcs] = await Promise.all([
          CandidateDataService.getCandidates(),
          ProcessDataService.getProcesses()
        ]);
        if (!isMounted) return;
        if (Array.isArray(freshCands)) setLiveCandidates(freshCands);
        if (Array.isArray(freshProcs)) setLiveProcesses(freshProcs);
      } catch (err) {
        console.warn('[AnalyticsView] Error sincronizando datos reales:', err);
      }
    };
    syncRealData();
    const interval = setInterval(syncRealData, 6000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // 3 filtros principales solicitados: Rango de fechas, Procesos y Quién lanzó el proceso
  const [dateRangeFilter, setDateRangeFilter] = useState<'Todos' | '7D' | '30D' | 'MES' | 'ANIO' | 'CUSTOM'>('Todos');
  const [customDateFrom, setCustomDateFrom] = useState<string>('');
  const [customDateTo, setCustomDateTo] = useState<string>('');
  const [selectedProcessFilter, setSelectedProcessFilter] = useState<string>('Todos');
  const [recruiterFilter, setRecruiterFilter] = useState<string>('Todos');
  const [sortOrder, setSortOrder] = useState<'fecha' | 'nombre' | 'perfil'>('fecha');

  // Search en tabla
  const [searchTerm, setSearchTerm] = useState('');

  // Dropdown open states
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  // Cerrar dropdowns con tecla ESC
  useEffect(() => {
    if (!openDropdown) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdown(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openDropdown]);

  // Opciones reales derivadas de los procesos cargados
  const processOptions = useMemo(() => {
    return [...liveProcesses].sort((a, b) => a.title.localeCompare(b.title));
  }, [liveProcesses]);

  const recruiterOptions = useMemo(() => {
    const unique = new Set<string>();
    liveProcesses.forEach(t => {
      const creator = (t.launchedBy || '').trim() || 'Sin asignar';
      unique.add(creator);
    });
    return ['Todos', ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
  }, [liveProcesses]);

  const dateRangeLabels: Record<string, string> = {
    'Todos': 'Rango de fechas',
    '7D': 'Últimos 7 días',
    '30D': 'Últimos 30 días',
    'MES': 'Este mes',
    'ANIO': 'Este año',
    'CUSTOM': customDateFrom || customDateTo
      ? `${customDateFrom || '...'} → ${customDateTo || '...'}`
      : 'Personalizado'
  };

  const selectedProcessLabel = useMemo(() => {
    if (selectedProcessFilter === 'Todos') return 'Procesos';
    const found = liveProcesses.find(t => t.id === selectedProcessFilter);
    return found ? found.title : 'Procesos';
  }, [selectedProcessFilter, liveProcesses]);

  const isAnyFilterActive =
    dateRangeFilter !== 'Todos' ||
    selectedProcessFilter !== 'Todos' ||
    recruiterFilter !== 'Todos' ||
    searchTerm.trim().length > 0;

  const resetAllFilters = () => {
    setDateRangeFilter('Todos');
    setCustomDateFrom('');
    setCustomDateTo('');
    setSelectedProcessFilter('Todos');
    setRecruiterFilter('Todos');
    setSearchTerm('');
    setOpenDropdown(null);
  };

  // Procesos reales filtrados por Rango de fechas + Proceso + Lanzado por
  const filteredProcesses = useMemo(() => {
    let list = [...liveProcesses];

    if (dateRangeFilter !== 'Todos') {
      const now = new Date();
      const nowMs = now.getTime();
      const fromMs = customDateFrom ? new Date(`${customDateFrom}T00:00:00`).getTime() : null;
      const toMs = customDateTo ? new Date(`${customDateTo}T23:59:59`).getTime() : null;

      list = list.filter(t => {
        const refTs = parseSafeTimestamp(t.createdAt) ?? parseSafeTimestamp(t.startDate);
        if (refTs === null) return false;

        if (dateRangeFilter === 'CUSTOM') {
          if (fromMs !== null && refTs < fromMs) return false;
          if (toMs !== null && refTs > toMs) return false;
          return true;
        }

        const diffDays = (nowMs - refTs) / (1000 * 60 * 60 * 24);
        if (dateRangeFilter === '7D') return diffDays >= 0 && diffDays <= 7;
        if (dateRangeFilter === '30D') return diffDays >= 0 && diffDays <= 30;
        const d = new Date(refTs);
        if (dateRangeFilter === 'MES') {
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }
        if (dateRangeFilter === 'ANIO') {
          return d.getFullYear() === now.getFullYear();
        }
        return true;
      });
    }

    if (selectedProcessFilter !== 'Todos') {
      list = list.filter(t => t.id === selectedProcessFilter);
    }

    if (recruiterFilter !== 'Todos') {
      list = list.filter(t => ((t.launchedBy || '').trim() || 'Sin asignar') === recruiterFilter);
    }

    return list;
  }, [liveProcesses, dateRangeFilter, customDateFrom, customDateTo, selectedProcessFilter, recruiterFilter]);

  // Tabla inferior: aplica también buscador y ordenamiento
  const fullProcessList = useMemo(() => {
    let list = [...filteredProcesses];

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(t =>
        t.title.toLowerCase().includes(q) ||
        (t.profileName || t.targetPosition || '').toLowerCase().includes(q) ||
        (t.launchedBy || '').toLowerCase().includes(q)
      );
    }

    if (sortOrder === 'nombre') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortOrder === 'perfil') {
      list.sort((a, b) => (a.profileName || a.targetPosition || '').localeCompare(b.profileName || b.targetPosition || ''));
    } else {
      list.sort((a, b) => (parseSafeTimestamp(b.createdAt) || 0) - (parseSafeTimestamp(a.createdAt) || 0));
    }

    return list.map(t => ({
      test: t,
      name: t.title,
      profile: t.profileName || t.targetPosition || 'Perfil General',
      launchedBy: (t.launchedBy || '').trim() || 'Sin asignar'
    }));
  }, [filteredProcesses, searchTerm, sortOrder]);

  // Candidatos reales filtrados por los procesos activos en el filtro (o todos si no hay filtro)
  const hasProcessScopeFilter =
    dateRangeFilter !== 'Todos' ||
    selectedProcessFilter !== 'Todos' ||
    recruiterFilter !== 'Todos';

  const filteredCandidates = useMemo(() => {
    if (!hasProcessScopeFilter) {
      return liveCandidates;
    }

    const allowedKeys = new Set<string>();
    filteredProcesses.forEach(p => {
      if (p.id) allowedKeys.add(p.id.toLowerCase());
      if (p.code) allowedKeys.add(p.code.toLowerCase());
    });

    if (allowedKeys.size === 0) return [];

    return liveCandidates.filter(c => {
      const tid = (c.testId || '').toLowerCase();
      return tid !== '' && allowedKeys.has(tid);
    });
  }, [liveCandidates, filteredProcesses, hasProcessScopeFilter]);

  // Clasificación real y mutuamente excluyente (100% consistente con EvaluarProcessListView y ProcessDetailControlView)
  const {
    completedList,
    inProgressList,
    notStartedList,
    disqualifiedList,
    finalistOrHiredList
  } = useMemo(() => {
    const disqualified: Candidate[] = [];
    const completed: Candidate[] = [];
    const inProgress: Candidate[] = [];
    const notStarted: Candidate[] = [];
    const finalistOrHired: Candidate[] = [];

    filteredCandidates.forEach(c => {
      const s = String(c.status || '').toUpperCase();
      const stage = String(c.currentStage || '').toUpperCase();
      const score = getCandidateScore(c);

      const isDisq =
        s === 'REJECTED' ||
        s === 'RECHAZADO' ||
        s === 'DESCALIFICADO' ||
        s === 'DISQUALIFIED' ||
        s === 'NO_DESEADO' ||
        s === 'NO_DESEADOS';

      if (isDisq) {
        disqualified.push(c);
        return;
      }

      const isFinStatus =
        s === 'FINALIST' ||
        s === 'FINALISTA' ||
        s === 'CONTRATADO' ||
        s === 'HIRED' ||
        s === 'SCORED' ||
        s === 'EVALUADO' ||
        s === 'COMPLETADO' ||
        s === 'FINALIZADO';

      const isFin =
        (isFinStatus && s !== 'IN_PROGRESS' && s !== 'EN_CURSO' && s !== 'EN_PROCESO') ||
        (score > 0 && Boolean(c.completedAt));

      if (isFin) {
        completed.push(c);
        if (s === 'FINALIST' || s === 'FINALISTA' || s === 'CONTRATADO' || s === 'HIRED') {
          finalistOrHired.push(c);
        }
        return;
      }

      const isInvStatus = s === 'INVITED' || s === 'INVITADO' || s === 'SIN_INICIAR';
      const isProg =
        !isInvStatus && (
          s === 'IN_PROGRESS' ||
          s === 'EN_CURSO' ||
          s === 'EN_PROCESO' ||
          Boolean(c.startedAt) ||
          Boolean((c as any).iniciado_en) ||
          score > 0 ||
          stage.includes('ETAPA_2') ||
          stage.includes('STAGE_2') ||
          stage.includes('ETAPA_3') ||
          stage.includes('STAGE_3')
        );

      if (isProg) {
        inProgress.push(c);
      } else {
        notStarted.push(c);
      }
    });

    return {
      completedList: completed,
      inProgressList: inProgress,
      notStartedList: notStarted,
      disqualifiedList: disqualified,
      finalistOrHiredList: finalistOrHired
    };
  }, [filteredCandidates]);

  const totalCandidates = filteredCandidates.length;
  const completedCandidates = completedList.length;
  const inProgressCandidates = inProgressList.length;
  const invitedCandidates = notStartedList.length;
  const rejectedCandidates = disqualifiedList.length;
  const finalistCandidates = finalistOrHiredList.length;

  const completedPct = totalCandidates > 0 ? Math.round((completedCandidates / totalCandidates) * 100) : 0;
  const inProgressPct = totalCandidates > 0 ? Math.round((inProgressCandidates / totalCandidates) * 100) : 0;
  const invitedPct = totalCandidates > 0 ? Math.round((invitedCandidates / totalCandidates) * 100) : 0;
  const rejectedPct = totalCandidates > 0 ? Math.round((rejectedCandidates / totalCandidates) * 100) : 0;
  const managedRate = totalCandidates > 0
    ? (((totalCandidates - invitedCandidates) / totalCandidates) * 100).toFixed(1).replace('.', ',')
    : '0,0';

  const launchedProcessesCount = filteredProcesses.filter(t => {
    const st = (t.processStatus || 'LANZADO').toUpperCase();
    return st === 'LANZADO' || st === 'EN_PROCESO';
  }).length;
  const closedProcessesCount = filteredProcesses.filter(t => (t.processStatus || '').toUpperCase() === 'CERRADO').length;
  const draftProcessesCount = filteredProcesses.filter(t => (t.processStatus || '').toUpperCase() === 'BORRADOR').length;
  const archivedProcessesCount = filteredProcesses.filter(t => (t.processStatus || '').toUpperCase() === 'ARCHIVADO').length;

  // Reacciones: calculadas exclusivamente con datos reales del filtro activo
  const desiredCount = finalistCandidates;
  const undecidedCount = Math.max(0, completedCandidates - finalistCandidates);
  const undesiredCount = rejectedCandidates;
  const totalReactions = desiredCount + undecidedCount + undesiredCount;

  // NPS: calculado exclusivamente sobre candidatos evaluados/finalizados con puntaje real obtenido
  const scoredCandidates = completedList.filter(c => getCandidateScore(c) > 0);
  const promotores = scoredCandidates.filter(c => getCandidateScore(c) >= 85).length;
  const neutros = scoredCandidates.filter(c => {
    const s = getCandidateScore(c);
    return s >= 70 && s < 85;
  }).length;
  const detractores = scoredCandidates.filter(c => getCandidateScore(c) < 70).length;
  const npsTotal = promotores + neutros + detractores;
  const npsScore = npsTotal > 0 ? Math.round(((promotores - detractores) / npsTotal) * 100) : 0;
  const npsPromoterPct = npsTotal > 0 ? Math.round((promotores / npsTotal) * 100) : 0;
  const npsNeutralPct = npsTotal > 0 ? Math.round((neutros / npsTotal) * 100) : 0;
  const npsDetractorPct = npsTotal > 0 ? Math.max(0, 100 - npsPromoterPct - npsNeutralPct) : 0;

  // Lanzado por: agrupar procesos filtrados por quién realmente los lanzó
  const launchedByEntries = useMemo(() => {
    const map: Record<string, number> = {};
    filteredProcesses.forEach(t => {
      const who = ((t.launchedBy || '').trim() || 'Sin asignar').toUpperCase();
      map[who] = (map[who] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [filteredProcesses]);

  const maxLaunched = launchedByEntries.length > 0 ? launchedByEntries[0][1] : 1;
  const BAR_COLORS = ['#F28C28', '#2F5BA8', '#2FA58B', '#E4572E', '#9B5DE5', '#0EA5E9'];

  // Estados del donut: proporciones reales sobre procesos filtrados
  const totalProcesses = filteredProcesses.length || 1;
  const launchedPct = Math.round((launchedProcessesCount / totalProcesses) * 100);
  const closedPct = Math.round((closedProcessesCount / totalProcesses) * 100);
  const draftPct = Math.round((draftProcessesCount / totalProcesses) * 100);

  // Cobertura calculada con días reales transcurridos (evita fechas DD/MM/YYYY inválidas o futuras)
  const coverageData = useMemo(() => {
    if (filteredProcesses.length === 0) return { avg: 0, min: 0, max: 0 };
    const now = Date.now();
    const daysList = filteredProcesses.map(t => {
      const start = parseSafeTimestamp(t.createdAt) ?? parseSafeTimestamp(t.startDate);
      if (start === null) return null;
      const isClosed = (t.processStatus || '').toUpperCase() === 'CERRADO';
      const parsedEnd = parseSafeTimestamp(t.endDate);
      const parsedUpdated = parseSafeTimestamp(t.updatedAt);
      const endRef = isClosed
        ? (parsedUpdated ?? parsedEnd ?? now)
        : (parsedEnd && parsedEnd < now ? parsedEnd : now);
      return Math.max(0, Math.round((endRef - start) / (1000 * 60 * 60 * 24)));
    }).filter((d): d is number => d !== null && !isNaN(d));

    if (daysList.length === 0) return { avg: 0, min: 0, max: 0 };
    const avg = Math.round(daysList.reduce((a, b) => a + b, 0) / daysList.length);
    const min = Math.min(...daysList);
    const max = Math.max(...daysList);
    return { avg, min, max };
  }, [filteredProcesses]);

  // Velocidad de contratación calculada únicamente sobre candidatos realmente finalizados con fecha completado_en
  const hiringSpeedData = useMemo(() => {
    const relevant = completedList.filter(c => Boolean(c.completedAt) && Boolean(c.invitedAt));
    if (relevant.length === 0) return { avg: 0, min: 0, max: 0 };
    const daysList = relevant.map(c => {
      const invited = parseSafeTimestamp(c.invitedAt);
      const completed = parseSafeTimestamp(c.completedAt);
      if (invited === null || completed === null) return null;
      return Math.max(0, Math.round((completed - invited) / (1000 * 60 * 60 * 24)));
    }).filter((d): d is number => d !== null && !isNaN(d));

    if (daysList.length === 0) return { avg: 0, min: 0, max: 0 };
    const avg = Math.round(daysList.reduce((a, b) => a + b, 0) / daysList.length);
    const min = Math.min(...daysList);
    const max = Math.max(...daysList);
    return { avg, min, max };
  }, [completedList]);

  return (
    <div className="font-sans text-[#161C3A] dark:text-[#F0F4FF] animate-in fade-in">
      <main className="w-full space-y-5 min-w-0">

        {/* Title & Filter Pills */}
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Rocket className="w-6 h-6 text-[#1F2A5E] dark:text-[#5B8AE0]" />
            <h1 className="text-2xl font-bold text-[#1F2A5E] dark:text-white tracking-tight font-sans">
              Analítica - Procesos
            </h1>
          </div>

          <p className="text-xs text-[#6B7494] dark:text-[#9AA5C4] max-w-3xl leading-relaxed">
            Este resumen gráfico muestra información clave sobre el estado y origen de los procesos, incluyendo quién los lanzó y la cobertura restante.
          </p>

          {/* Filtros reales: Rango de fechas, Procesos y Quién realmente lanzó el proceso */}
          <div className="flex flex-wrap items-center gap-2 pt-1 pb-1" onClick={(e) => { if ((e.target as HTMLElement).closest('[data-dropdown]') === null) setOpenDropdown(null); }}>

            {/* 1. Rango de fechas */}
            <div className="relative" data-dropdown>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'dateRange' ? null : 'dateRange')}
                className={`px-3.5 py-1.5 rounded-full border text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-2xs transition-all ${dateRangeFilter !== 'Todos'
                    ? 'border-[#2F5BA8] bg-[#2F5BA8]/10 text-[#2F5BA8] dark:text-[#5B8AE0]'
                    : 'border-[#DDE2EF] dark:border-[#2A3563] bg-white dark:bg-[#182044] text-[#6B7494] dark:text-[#9AA5C4] hover:border-[#2F5BA8]/40'
                  }`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[190px]">{dateRangeLabels[dateRangeFilter]}</span>
                <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${openDropdown === 'dateRange' ? 'rotate-180' : ''}`} />
              </button>
              {openDropdown === 'dateRange' && (
                <div className="absolute top-full left-0 mt-1.5 z-30 bg-white dark:bg-[#182044] border border-[#DDE2EF] dark:border-[#2A3563] rounded-xl shadow-xl min-w-[235px] py-1.5 overflow-hidden">
                  {(['Todos', '7D', '30D', 'MES', 'ANIO'] as const).map(opt => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setDateRangeFilter(opt);
                        if (opt !== 'Todos') {
                          setCustomDateFrom('');
                          setCustomDateTo('');
                        }
                        setOpenDropdown(null);
                      }}
                      className={`w-full text-left px-3.5 py-2 text-xs hover:bg-[#2F5BA8]/8 transition-colors cursor-pointer ${dateRangeFilter === opt ? 'font-bold text-[#2F5BA8] bg-[#2F5BA8]/6' : 'text-[#161C3A] dark:text-[#D0D8F0]'
                        }`}
                    >
                      {opt === 'Todos' ? 'Todos los rangos' : dateRangeLabels[opt]}
                    </button>
                  ))}

                  {/* Rango personalizado Desde - Hasta */}
                  <div className="border-t border-[#DDE2EF] dark:border-[#2A3563] mt-1 pt-2 px-3 pb-1.5 space-y-2">
                    <span className="text-[10px] font-bold text-[#6B7494] uppercase tracking-wider block">
                      Rango personalizado
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="text-[10px] text-[#6B7494] block mb-0.5">Desde</label>
                        <input
                          type="date"
                          value={customDateFrom}
                          onChange={(e) => {
                            setCustomDateFrom(e.target.value);
                            setDateRangeFilter('CUSTOM');
                          }}
                          className="w-full px-1.5 py-1 text-[11px] rounded-lg border border-[#DDE2EF] dark:border-[#2A3563] bg-[#F8FAFC] dark:bg-[#151D3F] text-[#161C3A] dark:text-white outline-none focus:border-[#2F5BA8]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-[#6B7494] block mb-0.5">Hasta</label>
                        <input
                          type="date"
                          value={customDateTo}
                          onChange={(e) => {
                            setCustomDateTo(e.target.value);
                            setDateRangeFilter('CUSTOM');
                          }}
                          className="w-full px-1.5 py-1 text-[11px] rounded-lg border border-[#DDE2EF] dark:border-[#2A3563] bg-[#F8FAFC] dark:bg-[#151D3F] text-[#161C3A] dark:text-white outline-none focus:border-[#2F5BA8]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Procesos */}
            <div className="relative" data-dropdown>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'process' ? null : 'process')}
                className={`px-3.5 py-1.5 rounded-full border text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-2xs transition-all ${selectedProcessFilter !== 'Todos'
                    ? 'border-[#2F5BA8] bg-[#2F5BA8]/10 text-[#2F5BA8] dark:text-[#5B8AE0]'
                    : 'border-[#DDE2EF] dark:border-[#2A3563] bg-white dark:bg-[#182044] text-[#6B7494] dark:text-[#9AA5C4] hover:border-[#2F5BA8]/40'
                  }`}
              >
                <Rocket className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[200px]">{selectedProcessLabel}</span>
                <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${openDropdown === 'process' ? 'rotate-180' : ''}`} />
              </button>
              {openDropdown === 'process' && (
                <div className="absolute top-full left-0 mt-1.5 z-30 bg-white dark:bg-[#182044] border border-[#DDE2EF] dark:border-[#2A3563] rounded-xl shadow-xl min-w-[240px] max-w-[300px] max-h-64 overflow-y-auto py-1">
                  <button
                    type="button"
                    onClick={() => { setSelectedProcessFilter('Todos'); setOpenDropdown(null); }}
                    className={`w-full text-left px-3.5 py-2 text-xs hover:bg-[#2F5BA8]/8 transition-colors cursor-pointer ${selectedProcessFilter === 'Todos' ? 'font-bold text-[#2F5BA8] bg-[#2F5BA8]/6' : 'text-[#161C3A] dark:text-[#D0D8F0]'
                      }`}
                  >
                    Todos los procesos ({liveProcesses.length})
                  </button>
                  {processOptions.map(proc => (
                    <button
                      key={proc.id}
                      type="button"
                      onClick={() => { setSelectedProcessFilter(proc.id); setOpenDropdown(null); }}
                      className={`w-full text-left px-3.5 py-2 text-xs hover:bg-[#2F5BA8]/8 transition-colors cursor-pointer truncate ${selectedProcessFilter === proc.id ? 'font-bold text-[#2F5BA8] bg-[#2F5BA8]/6' : 'text-[#161C3A] dark:text-[#D0D8F0]'
                        }`}
                      title={proc.title}
                    >
                      {proc.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Quién realmente lanzó el proceso */}
            <div className="relative" data-dropdown>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'recruiter' ? null : 'recruiter')}
                className={`px-3.5 py-1.5 rounded-full border text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-2xs transition-all ${recruiterFilter !== 'Todos'
                    ? 'border-[#2F5BA8] bg-[#2F5BA8]/10 text-[#2F5BA8] dark:text-[#5B8AE0]'
                    : 'border-[#DDE2EF] dark:border-[#2A3563] bg-white dark:bg-[#182044] text-[#6B7494] dark:text-[#9AA5C4] hover:border-[#2F5BA8]/40'
                  }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[200px]">{recruiterFilter === 'Todos' ? 'Lanzado por' : recruiterFilter}</span>
                <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${openDropdown === 'recruiter' ? 'rotate-180' : ''}`} />
              </button>
              {openDropdown === 'recruiter' && (
                <div className="absolute top-full left-0 mt-1.5 z-30 bg-white dark:bg-[#182044] border border-[#DDE2EF] dark:border-[#2A3563] rounded-xl shadow-xl min-w-[220px] max-w-[300px] max-h-64 overflow-y-auto py-1">
                  {recruiterOptions.map(opt => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => { setRecruiterFilter(opt); setOpenDropdown(null); }}
                      className={`w-full text-left px-3.5 py-2 text-xs hover:bg-[#2F5BA8]/8 transition-colors cursor-pointer truncate ${recruiterFilter === opt ? 'font-bold text-[#2F5BA8] bg-[#2F5BA8]/6' : 'text-[#161C3A] dark:text-[#D0D8F0]'
                        }`}
                      title={opt}
                    >
                      {opt === 'Todos' ? 'Todos los responsables' : opt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Reset filtros */}
            <button
              type="button"
              onClick={resetAllFilters}
              className={`p-1.5 rounded-xl border transition-all cursor-pointer shadow-2xs flex items-center justify-center ${isAnyFilterActive
                  ? 'border-[#E1005A] bg-[#E1005A]/10 text-[#E1005A] hover:bg-[#E1005A]/20'
                  : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#182044] text-[#E1005A] hover:bg-rose-50 dark:hover:bg-rose-950/30'
                }`}
              title="Restablecer todos los filtros"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

          </div>
        </div>

        {/* ========================================================================= */}
        {/* ROW 1: TOP KPI CARD (CANDIDATOS TOTALES STRIP)                            */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4 items-center">

            {/* Total */}
            <div className="space-y-1">
              <span className="text-xs font-bold text-[#161C3A] dark:text-zinc-300 block">
                Candidatos totales
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-[#1F2A5E] dark:text-white">
                {totalCandidates}
              </div>
            </div>

            {/* Finalizados */}
            <div className="space-y-1 border-l border-[#DDE2EF] dark:border-[#2A3563] pl-3">
              <div className="flex items-center justify-between text-[#6B7494]">
                <span className="text-xs font-medium">Finalizados</span>
                <Target className="w-3.5 h-3.5 text-[#2F5BA8]" />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-bold text-[#2F5BA8]">{completedCandidates}</span>
                <span className="text-[10px] text-[#6B7494]">{completedPct}%</span>
              </div>
            </div>

            {/* En progreso */}
            <div className="space-y-1 border-l border-[#DDE2EF] dark:border-[#2A3563] pl-3">
              <div className="flex items-center justify-between text-[#6B7494]">
                <span className="text-xs font-medium">En progreso</span>
                <Clock className="w-3.5 h-3.5 text-[#F28C28]" />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-bold text-[#F28C28]">{inProgressCandidates}</span>
                <span className="text-[10px] text-[#6B7494]">{inProgressPct}%</span>
              </div>
            </div>

            {/* Sin iniciar */}
            <div className="space-y-1 border-l border-[#DDE2EF] dark:border-[#2A3563] pl-3">
              <div className="flex items-center justify-between text-[#6B7494]">
                <span className="text-xs font-medium">Sin iniciar</span>
                <User className="w-3.5 h-3.5 text-[#1F2A5E] dark:text-zinc-400" />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-bold text-[#1F2A5E] dark:text-zinc-200">{invitedCandidates}</span>
                <span className="text-[10px] text-[#6B7494]">{invitedPct}%</span>
              </div>
            </div>

            {/* Descalificados */}
            <div className="space-y-1 border-l border-[#DDE2EF] dark:border-[#2A3563] pl-3">
              <div className="flex items-center justify-between text-[#6B7494]">
                <span className="text-xs font-medium">Descalificados</span>
                <UserX className="w-3.5 h-3.5 text-[#E4572E]" />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-bold text-[#E4572E]">{rejectedCandidates}</span>
                <span className="text-[10px] text-[#6B7494]">{rejectedPct}%</span>
              </div>
            </div>

            {/* Preseleccionados */}
            <div className="space-y-1 border-l border-[#DDE2EF] dark:border-[#2A3563] pl-3">
              <div className="flex items-center justify-between text-[#6B7494]">
                <span className="text-xs font-medium">Preseleccionados</span>
                <Users className="w-3.5 h-3.5 text-[#2FA58B]" />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-bold text-[#2FA58B]">{finalistCandidates}</span>
                <span className="text-[10px] text-[#6B7494]">{completedCandidates > 0 ? Math.round((finalistCandidates / completedCandidates) * 100) : 0}% de los finalizados</span>
              </div>
            </div>

          </div>
        </div>

        {/* ========================================================================= */}
        {/* ROW 2: Tasa de gestionados, Ternas finalistas, Contratados                 */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

          {/* Card 1: Tasa de gestionados */}
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#6B7494] mb-2">
              <span className="text-xs font-semibold">Tasa de gestionados</span>
              <RefreshCw className="w-4 h-4 text-[#6B7494]" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-[#1F2A5E] dark:text-white">
              {managedRate}%
            </div>
          </div>

          {/* Card 2: Ternas finalistas */}
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#6B7494] mb-2">
              <span className="text-xs font-semibold">Ternas finalistas</span>
              <Users className="w-4 h-4 text-[#6B7494]" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-[#1F2A5E] dark:text-white">
              {finalistCandidates}
            </div>
          </div>

          {/* Card 3: Contratados */}
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#6B7494] mb-2">
              <span className="text-xs font-semibold">Contratados</span>
              <IdCard className="w-4 h-4 text-[#6B7494]" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-[#1F2A5E] dark:text-white">
              {finalistCandidates}
            </div>
          </div>

        </div>

        {/* ========================================================================= */}
        {/* ROW 3: REACCIONES A CANDIDATOS & NPS CANDIDATOS                           */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Left Card: Reacciones a candidatos */}
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#161C3A] dark:text-zinc-200">
                Reacciones a candidatos
              </h3>
              <p className="text-xs text-[#6B7494] mt-0.5">
                {totalReactions} Reaccion{totalReactions !== 1 ? 'es' : ''} totales
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {/* Deseado */}
              <div className="p-3 rounded-xl bg-[#2FA58B]/10 border border-[#2FA58B]/20">
                <div className="flex items-center gap-1.5 text-[#2FA58B] text-xs font-medium">
                  <Smile className="w-3.5 h-3.5" />
                  <span>Deseado</span>
                </div>
                <div className="text-xl font-bold text-[#2FA58B] mt-2">
                  {desiredCount}
                </div>
              </div>

              {/* En duda */}
              <div className="p-3 rounded-xl bg-[#F28C28]/10 border border-[#F28C28]/20">
                <div className="flex items-center gap-1.5 text-[#F28C28] text-xs font-medium">
                  <Meh className="w-3.5 h-3.5" />
                  <span>En duda</span>
                </div>
                <div className="text-xl font-bold text-[#F28C28] mt-2">
                  {undecidedCount}
                </div>
              </div>

              {/* No deseado */}
              <div className="p-3 rounded-xl bg-[#E4572E]/10 border border-[#E4572E]/20">
                <div className="flex items-center gap-1.5 text-[#E4572E] text-xs font-medium">
                  <Frown className="w-3.5 h-3.5" />
                  <span>No deseado</span>
                </div>
                <div className="text-xl font-bold text-[#E4572E] mt-2">
                  {undesiredCount}
                </div>
              </div>
            </div>
          </div>

          {/* Right Card: NPS Candidatos */}
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#161C3A] dark:text-zinc-200">
                  NPS Candidatos
                </h3>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className={`text-2xl sm:text-3xl font-bold ${npsScore >= 50 ? 'text-[#2FA58B]' : npsScore >= 0 ? 'text-[#F28C28]' : 'text-[#E4572E]'}`}>
                    {npsScore}
                  </span>
                  <span className="text-xs text-[#6B7494]">Puntuación neta</span>
                </div>
              </div>

              {/* Star Badge */}
              <span className="px-2.5 py-1 rounded-xl bg-[#1F2A5E]/10 text-[#1F2A5E] dark:text-[#5B8AE0] text-xs font-bold flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-[#1F2A5E] dark:fill-[#5B8AE0]" />
                <span>{npsTotal}</span>
              </span>
            </div>

            {/* Tri-color gauge bar with arrow pointer */}
            <div className="space-y-1.5 pt-1">
              <div className="relative pt-2">
                {/* Pointer marker (pointing down at current distribution) */}
                {npsTotal > 0 && (
                  <div
                    className="absolute top-[-2px] z-10 transition-all -translate-x-1/2 flex flex-col items-center"
                    style={{ left: `${Math.min(95, Math.max(5, npsDetractorPct + npsNeutralPct / 2))}%` }}
                  >
                    <div className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] border-t-[#1F2A5E] dark:border-t-[#5B8AE0]" />
                  </div>
                )}

                <div className="h-6 w-full rounded-lg overflow-hidden flex border border-[#DDE2EF] dark:border-[#2A3563] shadow-2xs">
                  {npsDetractorPct > 0 && <div style={{ width: `${npsDetractorPct}%` }} className="bg-[#E4572E]" title="Detractores" />}
                  {npsNeutralPct > 0 && <div style={{ width: `${npsNeutralPct}%` }} className="bg-[#F28C28]" title="Neutros" />}
                  {npsPromoterPct > 0 && <div style={{ width: `${npsPromoterPct}%` }} className="bg-[#2FA58B]" title="Promotores" />}
                  {npsTotal === 0 && (
                    <div className="w-full bg-[#DDE2EF]/50 dark:bg-zinc-800 flex items-center justify-center text-[10px] text-[#6B7494]">
                      Sin evaluaciones completadas
                    </div>
                  )}
                </div>
              </div>

              {/* Legend underneath */}
              <div className="flex items-center gap-4 text-[10px] text-[#6B7494] pt-2">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#E4572E]" />
                  <span>Detractores: {detractores}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#F28C28]" />
                  <span>Neutros: {neutros}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#2FA58B]" />
                  <span>Promotores: {promotores}</span>
                </span>
              </div>
            </div>

          </div>

        </div>

        {/* ========================================================================= */}
        {/* ROW 4: COBERTURA, VELOCIDAD DE CONTRATACIÓN, FUENTE DE CANDIDATURAS       */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

          {/* Card 1: Cobertura */}
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-full bg-[#1F2A5E]/10 text-[#1F2A5E] dark:text-[#5B8AE0] flex items-center justify-center">
                <Rocket className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-bold text-[#161C3A] dark:text-zinc-300">
                Cobertura
              </h3>
            </div>

            {/* Semicircle Gauge (Arco superior orientado correctamente) */}
            <div className="flex flex-col items-center justify-center py-2">
              <div className="relative w-36 h-20 flex items-end justify-center">
                <svg viewBox="0 0 144 80" className="w-36 h-20 overflow-visible">
                  {/* Track base */}
                  <path
                    d="M 16 70 A 56 56 0 0 1 128 70"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    strokeLinecap="round"
                    className="text-[#DDE2EF]/70 dark:text-[#2A3563]"
                  />
                  {/* Arco activo */}
                  <path
                    d="M 16 70 A 56 56 0 0 1 128 70"
                    fill="none"
                    stroke="#1F2A5E"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray="175.9"
                    strokeDashoffset={175.9 * (1 - Math.min(1, Math.max(0.08, coverageData.avg > 0 ? coverageData.avg / 30 : 0.08)))}
                    className="dark:stroke-[#5B8AE0] transition-all duration-700"
                  />
                </svg>
                <div className="absolute bottom-0 text-center">
                  <span className="text-2xl font-extrabold text-[#1F2A5E] dark:text-white block leading-none">
                    {coverageData.avg}
                  </span>
                  <span className="text-[10px] font-bold text-[#6B7494] uppercase tracking-widest">DÍAS</span>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-[#6B7494] space-y-1 pt-1 border-t border-[#DDE2EF] dark:border-[#2A3563]">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-[#6B7494]" />
                <span>Proceso más rápido: <strong>{coverageData.min} días</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-[#6B7494]" />
                <span>Proceso más lento: <strong>{coverageData.max} días</strong></span>
              </div>
            </div>
          </div>

          {/* Card 2: Velocidad de contratación */}
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-full bg-[#2F5BA8]/10 text-[#2F5BA8] flex items-center justify-center font-bold text-xs">
                A=
              </div>
              <h3 className="text-xs font-bold text-[#161C3A] dark:text-zinc-300">
                Velocidad de contratación
              </h3>
            </div>

            {/* Semicircle Gauge (Arco superior orientado correctamente) */}
            <div className="flex flex-col items-center justify-center py-2">
              <div className="relative w-36 h-20 flex items-end justify-center">
                <svg viewBox="0 0 144 80" className="w-36 h-20 overflow-visible">
                  {/* Track base */}
                  <path
                    d="M 16 70 A 56 56 0 0 1 128 70"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    strokeLinecap="round"
                    className="text-[#DDE2EF]/70 dark:text-[#2A3563]"
                  />
                  {/* Arco activo */}
                  <path
                    d="M 16 70 A 56 56 0 0 1 128 70"
                    fill="none"
                    stroke="#2FA58B"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray="175.9"
                    strokeDashoffset={175.9 * (1 - Math.min(1, Math.max(0.08, hiringSpeedData.avg > 0 ? hiringSpeedData.avg / 30 : 0.08)))}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute bottom-0 text-center">
                  <span className="text-2xl font-extrabold text-[#2FA58B] block leading-none">
                    {hiringSpeedData.avg}
                  </span>
                  <span className="text-[10px] font-bold text-[#6B7494] uppercase tracking-widest">DÍAS</span>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-[#6B7494] space-y-1 pt-1 border-t border-[#DDE2EF] dark:border-[#2A3563]">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-[#6B7494]" />
                <span>Contratación más rápida: <strong>{hiringSpeedData.min} días</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-[#6B7494]" />
                <span>Contratación más lenta: <strong>{hiringSpeedData.max} días</strong></span>
              </div>
            </div>
          </div>

          {/* Card 3: Fuente de candidaturas */}
          <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs space-y-4 flex flex-col justify-between">
            <h3 className="text-xs font-bold text-[#161C3A] dark:text-zinc-300">
              Fuente de candidaturas
            </h3>

            {/* Light Blue Circle (100% Agregado Manual) */}
            <div className="flex justify-center py-2">
              <div className="w-24 h-24 rounded-full bg-[#2F5BA8]/15 border-2 border-white dark:border-[#2A3563] shadow-xs" />
            </div>

            <div className="flex items-center justify-center gap-2 text-xs text-[#6B7494] pt-1 border-t border-[#DDE2EF] dark:border-[#2A3563]">
              <span className="w-2 h-2 rounded-full bg-[#2F5BA8]" />
              <span>Agregado Manual ({totalCandidates})</span>
            </div>
          </div>

        </div>

        {/* ========================================================================= */}
        {/* ROW 5: LANZADO POR (BAR CHART) & ESTADOS (DONUT CHART)                    */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

          {/* Card 1: Lanzado por (Wide Bar Chart - datos reales) */}
          <div className="lg:col-span-8 bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs space-y-4">
            <h3 className="text-xs font-bold text-[#161C3A] dark:text-zinc-300">
              Lanzado por
            </h3>

            {launchedByEntries.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-[#6B7494]">Sin datos disponibles</div>
            ) : (
              <div className="h-44 flex items-end gap-4 sm:gap-8 px-6 pb-2 ml-4 border-b border-l border-[#DDE2EF] dark:border-[#2A3563] relative overflow-x-auto">
                {/* Y Axis */}
                <div className="absolute left-[-28px] top-0 bottom-0 flex flex-col justify-between text-[10px] text-[#6B7494] font-mono">
                  <span>{maxLaunched}</span>
                  <span>{Math.round(maxLaunched * 0.75)}</span>
                  <span>{Math.round(maxLaunched * 0.5)}</span>
                  <span>{Math.round(maxLaunched * 0.25)}</span>
                  <span>0</span>
                </div>

                {launchedByEntries.map(([name, count], i) => (
                  <div key={name} className="flex-1 min-w-[64px] flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] font-bold text-[#1F2A5E] dark:text-white">{count}</span>
                    <div
                      className="w-12 sm:w-14 rounded-t-lg transition-all"
                      style={{
                        backgroundColor: BAR_COLORS[i % BAR_COLORS.length],
                        height: `${Math.max(6, Math.round((count / maxLaunched) * 100))}%`,
                        border: `1px solid ${BAR_COLORS[i % BAR_COLORS.length]}66`
                      }}
                    />
                    <span className="text-[10px] font-bold text-[#6B7494] text-center truncate max-w-[96px]" title={name}>{name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 2: Estados (Donut SVG - datos reales) */}
          <div className="lg:col-span-4 bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs space-y-4 flex flex-col justify-between">
            <h3 className="text-xs font-bold text-[#161C3A] dark:text-zinc-300">
              Estados de procesos
            </h3>

            {/* Donut SVG dinámico */}
            <div className="flex justify-center py-2">
              {filteredProcesses.length === 0 ? (
                <div className="w-28 h-28 rounded-full border-[14px] border-[#DDE2EF] dark:border-[#2A3563] flex items-center justify-center">
                  <span className="text-[10px] text-[#6B7494]">0</span>
                </div>
              ) : (
                <div className="relative w-28 h-28">
                  <svg viewBox="0 0 36 36" className="w-28 h-28 -rotate-90">
                    {/* Lanzados */}
                    <circle cx="18" cy="18" r="14" fill="none" stroke="#F28C28" strokeWidth="4"
                      strokeDasharray={`${launchedPct * 0.879} ${100 - launchedPct * 0.879}`}
                      strokeDashoffset="0" />
                    {/* Cerrados */}
                    <circle cx="18" cy="18" r="14" fill="none" stroke="#2FA58B" strokeWidth="4"
                      strokeDasharray={`${closedPct * 0.879} ${100 - closedPct * 0.879}`}
                      strokeDashoffset={`${-(launchedPct * 0.879)}`} />
                    {/* Borradores */}
                    {draftPct > 0 && (
                      <circle cx="18" cy="18" r="14" fill="none" stroke="#6B7494" strokeWidth="4"
                        strokeDasharray={`${draftPct * 0.879} ${100 - draftPct * 0.879}`}
                        strokeDashoffset={`${-((launchedPct + closedPct) * 0.879)}`} />
                    )}
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-sm font-bold text-[#1F2A5E] dark:text-white">{filteredProcesses.length}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Legend */}
            <div className="flex flex-col gap-1.5 text-xs text-[#6B7494] pt-1 border-t border-[#DDE2EF] dark:border-[#2A3563]">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#F28C28]" />
                <span>Lanzados ({launchedProcessesCount})</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#2FA58B]" />
                <span>Cerrados ({closedProcessesCount})</span>
              </span>
              {draftProcessesCount > 0 && (
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#6B7494]" />
                  <span>Borradores ({draftProcessesCount})</span>
                </span>
              )}
              {archivedProcessesCount > 0 && (
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#E4572E]" />
                  <span>Archivados ({archivedProcessesCount})</span>
                </span>
              )}
            </div>
          </div>

        </div>

        {/* ========================================================================= */}
        {/* ROW 6: LISTADO DE PROCESOS TABLE                                          */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-[#182044] rounded-2xl border border-[#DDE2EF] dark:border-[#2A3563] p-5 shadow-2xs space-y-4">

          {/* Header & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h3 className="text-base font-bold text-[#161C3A] dark:text-white">
              Listado de procesos
            </h3>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              {/* Search */}
              <div className="relative flex-1 sm:flex-initial min-w-[200px] sm:min-w-[260px]">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Buscar por nombre de proceso o perfil"
                  className="w-full pl-3 pr-8 py-1.5 text-xs rounded-xl border border-[#DDE2EF] dark:border-[#2A3563] bg-white dark:bg-[#151D3F] text-[#161C3A] dark:text-white placeholder:text-[#6B7494] outline-none focus:border-[#2F5BA8]"
                />
                <Search className="w-3.5 h-3.5 text-[#6B7494] absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>

              {/* Sort Dropdown */}
              <div className="flex items-center gap-1.5 text-xs text-[#6B7494]">
                <span>Ordenar:</span>
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as 'fecha' | 'nombre' | 'perfil')}
                  className="font-semibold text-[#161C3A] dark:text-zinc-300 bg-transparent outline-none cursor-pointer"
                >
                  <option value="fecha" className="text-[#161C3A]">Fecha</option>
                  <option value="nombre" className="text-[#161C3A]">Nombre</option>
                  <option value="perfil" className="text-[#161C3A]">Perfil</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[#6B7494] font-medium border-b border-[#DDE2EF] dark:border-[#2A3563]">
                <tr>
                  <th className="py-3 px-2 font-normal">Nombre</th>
                  <th className="py-3 px-2 font-normal">Perfil</th>
                  <th className="py-3 px-2 font-normal">Lanzado por</th>
                  <th className="py-3 px-2 text-right font-normal">Ver más</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2EF]/60 dark:divide-[#2A3563]/60">
                {fullProcessList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-[#6B7494]">
                      No hay procesos que coincidan con los filtros seleccionados.
                    </td>
                  </tr>
                ) : fullProcessList.map((p, idx) => (
                  <tr key={idx} className="hover:bg-[#E9EDF6]/40 dark:hover:bg-white/5 transition-colors">
                    <td
                      className="py-3.5 px-2 font-semibold text-[#2F5BA8] hover:underline cursor-pointer"
                      onClick={() => onViewProcess?.(p.test)}
                    >
                      {p.name}
                    </td>
                    <td className="py-3.5 px-2 text-[#6B7494] dark:text-[#9AA5C4]">
                      {p.profile}
                    </td>
                    <td className="py-3.5 px-2 text-[#6B7494] dark:text-[#9AA5C4]">
                      {p.launchedBy}
                    </td>
                    <td className="py-3.5 px-2 text-right">
                      <button
                        type="button"
                        onClick={() => onViewProcess?.(p.test)}
                        className="p-1 rounded-lg text-[#2F5BA8] hover:bg-[#2F5BA8]/10 cursor-pointer transition-colors"
                        title="Ver detalle del proceso"
                      >
                        <Search className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>

      </main>

    </div>
  );
};

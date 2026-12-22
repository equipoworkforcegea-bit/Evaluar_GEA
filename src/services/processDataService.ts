import { supabase } from './supabaseClient';
import { EvaluationTest, TestStageConfig } from '../types';
import { INITIAL_EVALUATION_TESTS } from '../data/testTemplates';
import { AuthStorage } from './authStorage';

// Helper para validar o generar UUID v4 de forma segura (sin fallar en contextos HTTP sin crypto.randomUUID)
export function generateSafeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try {
      return crypto.randomUUID();
    } catch {}
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function ensureUuid(id?: string): string {
  if (id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return id;
  }
  return generateSafeUuid();
}

/**
 * Resuelve el nombre del creador o reclutador que realmente lanzó el perfil o proceso
 */
function resolveLaunchedByName(
  row: any,
  meta?: any,
  notifCreatorsMap?: Record<string, string>,
  usersMap?: Record<string, string>
): string {
  // 1. Nombre explícito en columna lanzado_por_nombre
  if (row?.lanzado_por_nombre && String(row.lanzado_por_nombre).trim()) {
    return String(row.lanzado_por_nombre).trim();
  }

  // 2. Columna lanzado_por (puede ser texto directo o UUID referenciando usuarios_admin)
  if (row?.lanzado_por && String(row.lanzado_por).trim()) {
    const rawVal = String(row.lanzado_por).trim();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawVal);
    if (isUuid) {
      if (usersMap && usersMap[rawVal]) return usersMap[rawVal];
    } else {
      return rawVal;
    }
  }

  // 3. Registro persistido en tabla notificaciones (PROCESS_CREATOR) para soporte multi-dispositivo
  if (notifCreatorsMap) {
    if (row?.id && notifCreatorsMap[row.id]) return notifCreatorsMap[row.id];
    if (row?.codigo && notifCreatorsMap[row.codigo]) return notifCreatorsMap[row.codigo];
  }

  // 4. Respaldo en localStorage del navegador donde se creó
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('evaluar_process_creators');
      if (raw) {
        const map = JSON.parse(raw);
        if (row?.id && map[row.id]) return map[row.id];
        if (row?.codigo && map[row.codigo]) return map[row.codigo];
      }
    } catch {}
  }

  // 5. Metadata embebida
  if (meta?.launchedBy && String(meta.launchedBy).trim()) return String(meta.launchedBy).trim();
  if (meta?.createdBy && String(meta.createdBy).trim()) return String(meta.createdBy).trim();

  return 'Sin asignar';
}

// Mapeo de fila Supabase `procesos_evaluacion` a `EvaluationTest`
function mapRowToProcess(
  row: any,
  notifCreatorsMap?: Record<string, string>,
  usersMap?: Record<string, string>
): EvaluationTest {
  const perfil = row.perfiles_puesto;
  const rawComp = perfil?.competencias;
  const meta = (rawComp && typeof rawComp === 'object' && !Array.isArray(rawComp))
    ? (rawComp._metadata || {})
    : {};

  let comps: string[] = [];
  if (Array.isArray(meta.selectedList) && meta.selectedList.length > 0) {
    comps = meta.selectedList;
  } else if (rawComp && typeof rawComp === 'object') {
    comps = Object.keys(rawComp).filter(k => !k.startsWith('_'));
  }
  if (comps.length === 0 && Array.isArray(row.competencias_seleccionadas)) {
    comps = row.competencias_seleccionadas;
  }

  const knowledgeQuestionnaires = Array.isArray(meta.knowledgeQuestionnaires)
    ? meta.knowledgeQuestionnaires
    : (Array.isArray(meta.knowledgeItems) ? meta.knowledgeItems.map((k: any) => typeof k === 'string' ? k : k.name) : []);

  const stages = Array.isArray(meta.stages) && meta.stages.length > 0
    ? meta.stages
    : [
        {
          id: 'STAGE_1_PSYCHO',
          category: 'PSYCHOLOGICAL',
          name: 'Etapa 1: Prueba de Conocimientos',
          description: 'Evaluación de conocimientos y razonamiento especializado',
          durationMinutes: 15,
          questionCount: 20,
          weightPercent: 35,
          isEnabled: true
        },
        {
          id: 'STAGE_2_EMOTIONAL',
          category: 'EMOTIONAL',
          name: 'Etapa 2: Prueba DISC (Conducta y Estilo Laboral)',
          description: 'Perfil conductual, estilo de comunicación y adaptación',
          durationMinutes: 15,
          questionCount: 24,
          weightPercent: 30,
          isEnabled: true
        },
        {
          id: 'STAGE_3_COMPETENCIES',
          category: 'COMPETENCIES',
          name: 'Etapa 3: Evaluación de Competencias Laborales',
          description: 'Medición de aptitudes y desempeño profesional orientadas a la vacante',
          durationMinutes: 15,
          questionCount: 10,
          weightPercent: 35,
          isEnabled: true
        }
      ];

  return {
    id: row.id,
    code: row.codigo || 'PROC-GEA',
    title: row.titulo || 'Proceso de Selección',
    targetPosition: row.puesto_objetivo || 'Asesor Operativo',
    profileName: perfil?.titulo || row.puesto_objetivo || 'Perfil General',
    profileId: row.perfil_puesto_id || perfil?.id,
    description: row.descripcion || '',
    instructions: row.instrucciones || 'Examen de evaluación psicométrica y situacional.',
    totalDurationMinutes: row.duracion_total_minutos || 45,
    difficultyLevel: row.nivel_dificultad || 'MEDIO',
    processStatus: (row.estado as any) || 'LANZADO',
    isActive: row.activo !== false,
    startDate: row.fecha_inicio ? new Date(row.fecha_inicio).toLocaleDateString('es-PE') : 'Hoy',
    endDate: row.fecha_fin ? new Date(row.fecha_fin).toLocaleDateString('es-PE') : '31/12/2026',
    launchedBy: resolveLaunchedByName(row, meta, notifCreatorsMap, usersMap),
    createdAt: row.creado_en || new Date().toISOString(),
    updatedAt: row.actualizado_en || new Date().toISOString(),
    candidateCount: 0,
    completedCount: 0,
    inProgressCount: 0,
    hiredCount: 0,
    averageScore: 0,
    selectedCompetencies: comps,
    competencias: rawComp,
    competenciesMinApprovalScore: Number(meta.competenciesMinApprovalScore ?? meta.competenciesApprovalPercentage ?? 70),
    knowledgeMinApprovalScore: Number(meta.knowledgeMinApprovalScore ?? meta.knowledgeApprovalPercentage ?? 70),
    knowledgeQuestionnaires,
    knowledgeItems: meta.knowledgeItems || [],
    competencyLevels: meta.competencyLevels || {},
    competencyWeights: meta.competencyWeights || {},
    stages
  } as any;
}

// Mapeo de fila Supabase `perfiles_puesto` a `EvaluationTest` (catálogo)
function mapRowToProfile(row: any): EvaluationTest {
  let compKeys: string[] = [];
  if (Array.isArray(row.competencias)) {
    compKeys = row.competencias.filter((k: any) => typeof k === 'string' && !k.startsWith('_'));
  } else if (row.competencias && typeof row.competencias === 'object') {
    if (Array.isArray(row.competencias._metadata?.selectedList)) {
      compKeys = row.competencias._metadata.selectedList;
    } else {
      compKeys = Object.keys(row.competencias).filter(k => !k.startsWith('_'));
    }
  }

  const metadata = (row.competencias && typeof row.competencias === 'object' && !Array.isArray(row.competencias))
    ? (row.competencias._metadata || {})
    : {};

  // Extraer cuestionarios de conocimiento configurados
  let parsedKnowledgeQuestionnaires: string[] = [];
  if (Array.isArray(metadata.knowledgeQuestionnaires)) {
    parsedKnowledgeQuestionnaires = metadata.knowledgeQuestionnaires;
  } else if (Array.isArray(metadata.stages)) {
    const knowStage = metadata.stages.find((s: any) => s.id === 'STAGE_CONOCIMIENTOS');
    if (knowStage?.description && knowStage.description.includes('Cuestionarios: ')) {
      parsedKnowledgeQuestionnaires = knowStage.description
        .replace('Cuestionarios: ', '')
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean);
    }
  }

  return {
    id: row.id,
    code: row.codigo || 'PERF-GEA',
    title: row.titulo || 'Perfil de Puesto',
    targetPosition: row.puesto_objetivo || 'Asesor Operativo',
    profileName: row.titulo,
    description: row.descripcion || '',
    instructions: 'Perfil de puesto y batería psicométrica asociada.',
    totalDurationMinutes: metadata.duration || 45,
    difficultyLevel: metadata.difficulty || 'MEDIO',
    processStatus: row.activo !== false ? 'LANZADO' : 'BORRADOR',
    isActive: row.activo !== false,
    startDate: new Date(row.creado_en || Date.now()).toLocaleDateString('es-PE'),
    endDate: '31/12/2026',
    launchedBy: resolveLaunchedByName(row, metadata),
    createdAt: row.creado_en || new Date().toISOString(),
    updatedAt: row.actualizado_en || new Date().toISOString(),
    candidateCount: 0,
    completedCount: 0,
    inProgressCount: 0,
    hiredCount: 0,
    averageScore: 0,
    selectedCompetencies: compKeys,
    competencias: row.competencias,
    competenciesMinApprovalScore: Number(metadata.competenciesMinApprovalScore ?? metadata.competenciesApprovalPercentage ?? 70),
    knowledgeMinApprovalScore: Number(metadata.knowledgeMinApprovalScore ?? metadata.knowledgeApprovalPercentage ?? 70),
    competencyLevels: metadata.competencyLevels || {},
    competencyWeights: metadata.competencyWeights || {},
    knowledgeQuestionnaires: parsedKnowledgeQuestionnaires,
    knowledgeItems: metadata.knowledgeItems || [],
    stages: metadata.stages || []
  } as any;
}

export const ProcessDataService = {
  /**
   * Carga todos los procesos desde la tabla `procesos_evaluacion` en Supabase
   */
  async getProcesses(): Promise<EvaluationTest[]> {
    try {
      const [procRes, notifRes, usersRes] = await Promise.all([
        supabase
          .from('procesos_evaluacion')
          .select('*, perfiles_puesto(titulo, puesto_objetivo, competencias)')
          .order('creado_en', { ascending: false }),
        supabase
          .from('notificaciones')
          .select('proceso_id, mensaje')
          .eq('tipo', 'SISTEMA')
          .eq('titulo', 'PROCESS_CREATOR'),
        supabase
          .from('usuarios_admin')
          .select('id, nombre_completo, rol')
      ]);

      const { data, error } = procRes;

      const notifCreatorsMap: Record<string, string> = {};
      (notifRes.data || []).forEach((n: any) => {
        if (n.proceso_id && n.mensaje) {
          notifCreatorsMap[n.proceso_id] = String(n.mensaje).trim();
        }
      });

      const usersMap: Record<string, string> = {};
      (usersRes.data || []).forEach((u: any) => {
        if (u.id && u.nombre_completo) {
          const roleName = u.rol === 'SUPER_ADMIN'
            ? 'Super Administrador'
            : u.rol === 'ADMIN'
              ? 'Administrador'
              : u.rol === 'RECLUTADOR'
                ? 'Reclutador'
                : 'Selección';
          usersMap[u.id] = `${u.nombre_completo} (${roleName})`;
        }
      });

      // Si Supabase respondió sin error, es la única fuente de verdad (no resucitar procesos eliminados desde localStorage)
      if (!error && Array.isArray(data)) {
        const mapped = data.map((row: any) => mapRowToProcess(row, notifCreatorsMap, usersMap));

        // Limpiar cualquier proceso viejo/eliminado del caché local y conservar únicamente pendientes offline reales
        try {
          if (typeof window !== 'undefined') {
            const raw = localStorage.getItem('evaluar_custom_processes');
            if (raw) {
              const locals: any[] = JSON.parse(raw);
              const pendingOffline = locals.filter(
                l => l?._offlineOnly === true && !mapped.some(m => m.id === l.id)
              );
              if (pendingOffline.length > 0) {
                localStorage.setItem('evaluar_custom_processes', JSON.stringify(pendingOffline));
                return [...mapped, ...pendingOffline];
              }
              localStorage.removeItem('evaluar_custom_processes');
            }
          }
        } catch {}

        return mapped;
      }

      // Solo usar respaldo local / plantilla si la consulta a Supabase falló por red
      try {
        if (typeof window !== 'undefined') {
          const raw = localStorage.getItem('evaluar_custom_processes');
          if (raw) {
            const locals: EvaluationTest[] = JSON.parse(raw);
            if (locals.length > 0) return locals;
          }
        }
      } catch {}

      return INITIAL_EVALUATION_TESTS;
    } catch (err) {
      console.warn('[ProcessDataService] Excepción al cargar procesos:', err);
      try {
        if (typeof window !== 'undefined') {
          const raw = localStorage.getItem('evaluar_custom_processes');
          if (raw) {
            const locals: EvaluationTest[] = JSON.parse(raw);
            return [...locals, ...INITIAL_EVALUATION_TESTS];
          }
        }
      } catch {}
      return INITIAL_EVALUATION_TESTS;
    }
  },

  /**
   * Carga todos los perfiles de puesto desde la tabla `perfiles_puesto` en Supabase
   */
  async getProfiles(): Promise<EvaluationTest[]> {
    try {
      const { data, error } = await supabase
        .from('perfiles_puesto')
        .select('*')
        .order('creado_en', { ascending: false });

      if (error) {
        console.warn('[ProcessDataService] Error cargando perfiles de Supabase:', error.message);
        return [];
      }

      return (data || []).map(mapRowToProfile);
    } catch (err) {
      console.warn('[ProcessDataService] Excepción al cargar perfiles:', err);
      return [];
    }
  },

  /**
   * Guarda un nuevo perfil en la base de datos Supabase (`perfiles_puesto`)
   */
  async createProfile(profile: EvaluationTest): Promise<EvaluationTest | null> {
    try {
      const uuid = ensureUuid(profile.id);
      
      const compLevels = (profile as any).competencyLevels || {};
      const compWeights = (profile as any).competencyWeights || {};
      const compMinScore = (profile as any).competenciesMinApprovalScore ?? 70;
      const knowMinScore = (profile as any).knowledgeMinApprovalScore ?? 70;

      const compMap: Record<string, any> = {};
      (profile.selectedCompetencies || []).forEach(c => {
        compMap[c] = compLevels[c] ?? 7;
      });

      // Guardar etapas, dificultad, cuestionarios, pesos, niveles y criterios en _metadata dentro de competencias (jsonb)
      compMap._metadata = {
        difficulty: profile.difficultyLevel || 'MEDIO',
        duration: profile.totalDurationMinutes || 45,
        stages: profile.stages || [],
        knowledgeQuestionnaires: profile.knowledgeQuestionnaires || [],
        knowledgeItems: (profile as any).knowledgeItems || [],
        selectedList: profile.selectedCompetencies || [],
        competencyLevels: compLevels,
        competencyWeights: compWeights,
        competenciesMinApprovalScore: compMinScore,
        competenciesApprovalPercentage: compMinScore,
        knowledgeMinApprovalScore: knowMinScore,
        knowledgeApprovalPercentage: knowMinScore,
        launchedBy: profile.launchedBy
      };

      const targetPosClean = (profile.targetPosition || profile.title || 'GEN')
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 3)
        .toUpperCase() || 'POS';

      let baseCode = profile.code?.trim() || `PRF-${targetPosClean}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

      // Comprobar colisión de código con perfiles_puesto existentes
      const { data: existing } = await supabase
        .from('perfiles_puesto')
        .select('id')
        .eq('codigo', baseCode)
        .maybeSingle();

      let finalCode = baseCode;
      if (existing && existing.id !== uuid) {
        finalCode = `${baseCode}-${Math.floor(100 + Math.random() * 900)}`;
      }

      const payload = {
        id: uuid,
        codigo: finalCode,
        titulo: profile.title,
        puesto_objetivo: profile.targetPosition || profile.title,
        descripcion: profile.description || '',
        competencias: compMap,
        activo: true,
        creado_en: new Date().toISOString(),
        actualizado_en: new Date().toISOString()
      };

      let { data, error } = await supabase
        .from('perfiles_puesto')
        .upsert(payload)
        .select()
        .single();

      // Si aún hubo colisión de código único (código 23505), reintentar con sufijo único garantizado
      if (error && (error.code === '23505' || error.message?.includes('codigo'))) {
        payload.codigo = `PRF-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
        const retry = await supabase
          .from('perfiles_puesto')
          .upsert(payload)
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error) {
        console.error('[ProcessDataService] Error guardando perfil en Supabase:', error.message);
        return null;
      }

      return mapRowToProfile(data);
    } catch (err) {
      console.error('[ProcessDataService] Excepción al guardar perfil:', err);
      return null;
    }
  },

  /**
   * Actualiza el campo `activo` de un perfil de puesto en Supabase
   */
  async updateProfileActive(profileId: string, isActive: boolean): Promise<void> {
    try {
      const { error } = await supabase
        .from('perfiles_puesto')
        .update({ activo: isActive, actualizado_en: new Date().toISOString() })
        .eq('id', profileId);
      if (error) {
        console.error('[ProcessDataService] Error actualizando activo del perfil:', error.message);
      }
    } catch (err) {
      console.error('[ProcessDataService] Excepción al actualizar activo del perfil:', err);
    }
  },

  /**
   * Actualiza directamente la columna `competencias` de un perfil en Supabase (`perfiles_puesto`)
   */
  async updateProfileCompetencies(
    profileId: string, 
    competencies: string[], 
    levels?: Record<string, number>,
    weights?: Record<string, number>
  ): Promise<boolean> {
    try {
      const uuid = ensureUuid(profileId);
      const { data: row } = await supabase
        .from('perfiles_puesto')
        .select('competencias')
        .eq('id', uuid)
        .maybeSingle();

      const existingMeta = (row?.competencias && typeof row.competencias === 'object' && !Array.isArray(row.competencias))
        ? (row.competencias._metadata || {})
        : {};

      const existingLevels = existingMeta.competencyLevels || {};
      const mergedLevels = { ...existingLevels, ...(levels || {}) };

      const existingWeights = existingMeta.competencyWeights || {};
      const mergedWeights = { ...existingWeights, ...(weights || {}) };

      const compMap: Record<string, any> = {};
      competencies.forEach(c => {
        compMap[c] = mergedLevels[c] || 7;
      });
      compMap._metadata = {
        ...existingMeta,
        selectedList: competencies,
        competencyLevels: mergedLevels,
        competencyWeights: mergedWeights
      };

      const { error } = await supabase
        .from('perfiles_puesto')
        .update({
          competencias: compMap,
          actualizado_en: new Date().toISOString()
        })
        .eq('id', uuid);

      if (error) {
        console.error('[ProcessDataService] Error actualizando competencias en Supabase:', error.message);
        return false;
      }

      return true;
    } catch (err) {
      console.error('[ProcessDataService] Excepción al actualizar competencias:', err);
      return false;
    }
  },

  /**
   * Guarda un nuevo proceso en la base de datos Supabase (`procesos_evaluacion`)
   */
  /**
   * Actualiza el estado (estado / activo) de un proceso en Supabase
   */
  async updateProcessStatus(
    processId: string,
    newStatus: 'LANZADO' | 'EN_PROCESO' | 'CERRADO' | 'BORRADOR'
  ): Promise<void> {
    try {
      const isActive = newStatus === 'LANZADO' || newStatus === 'EN_PROCESO';
      const { error } = await supabase
        .from('procesos_evaluacion')
        .update({
          estado: newStatus,
          activo: isActive,
          actualizado_en: new Date().toISOString()
        })
        .eq('id', processId);
      if (error) {
        console.error('[ProcessDataService] Error actualizando estado del proceso:', error.message);
      }
    } catch (err) {
      console.error('[ProcessDataService] Excepción al actualizar estado del proceso:', err);
    }
  },

  /**
   * Elimina permanentemente un proceso de Supabase
   */
  async deleteProcess(processId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('procesos_evaluacion')
        .delete()
        .eq('id', processId);
      if (error) {
        console.error('[ProcessDataService] Error eliminando proceso:', error.message);
        return false;
      }
      try {
        if (typeof window !== 'undefined') {
          const raw = localStorage.getItem('evaluar_custom_processes');
          if (raw) {
            const localList: EvaluationTest[] = JSON.parse(raw);
            localStorage.setItem(
              'evaluar_custom_processes',
              JSON.stringify(localList.filter(p => p.id !== processId))
            );
          }
        }
      } catch {}
      return true;
    } catch (err) {
      console.error('[ProcessDataService] Excepción al eliminar proceso:', err);
      return false;
    }
  },

  async createProcess(process: EvaluationTest, profileId?: string): Promise<EvaluationTest | null> {
    const uuid = ensureUuid(process.id);
    try {
      let validProfileId = profileId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(profileId)
        ? profileId
        : ((process as any).profileId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test((process as any).profileId)
            ? (process as any).profileId
            : null);

      // Si no viene perfil explícito, resolver automáticamente buscando por coincidencia con el perfil
      if (!validProfileId) {
        const candidateProfileName = (process.profileName || process.targetPosition || process.title || '')
          .replace(/\s+\d{4}\s+\d{2}\s+\d{2}.*$/, '')
          .trim();
        if (candidateProfileName) {
          try {
            const { data: matchedProfile } = await supabase
              .from('perfiles_puesto')
              .select('id')
              .or(`titulo.ilike.${candidateProfileName},puesto_objetivo.ilike.${candidateProfileName}`)
              .order('creado_en', { ascending: false })
              .limit(1)
              .maybeSingle();
            if (matchedProfile?.id) {
              validProfileId = matchedProfile.id;
            }
          } catch (matchErr) {
            console.warn('[ProcessDataService] No se pudo auto-resolver perfil:', matchErr);
          }
        }
      }

      const currentSession = AuthStorage.getSession();
      const creatorName = process.launchedBy?.trim() || (
        currentSession?.fullName
          ? `${currentSession.fullName}${currentSession.position ? ` (${currentSession.position})` : ''}`
          : 'Sin asignar'
      );

      let payload: any = {
        id: uuid,
        codigo: process.code || `PROC-${Date.now().toString(36).toUpperCase()}`,
        perfil_puesto_id: validProfileId,
        titulo: process.title,
        puesto_objetivo: process.targetPosition || 'Asesor Operativo',
        descripcion: process.description || '',
        instrucciones: process.instructions || '',
        duracion_total_minutos: process.totalDurationMinutes || 45,
        nivel_dificultad: process.difficultyLevel || 'MEDIO',
        estado: process.processStatus || 'LANZADO',
        activo: process.isActive !== false,
        lanzado_por: creatorName,
        creado_en: new Date().toISOString(),
        actualizado_en: new Date().toISOString()
      };

      if (process.startDate) {
        try {
          const d = new Date(process.startDate);
          if (!isNaN(d.getTime())) payload.fecha_inicio = d.toISOString();
        } catch {}
      }
      if (process.endDate) {
        try {
          const d = new Date(process.endDate);
          if (!isNaN(d.getTime())) payload.fecha_fin = d.toISOString();
        } catch {}
      }

      // Bucle de inserción con tolerancia a esquemas variables y columnas faltantes
      let res: any = null;
      let attempts = 0;
      const maxAttempts = 6;

      while (attempts < maxAttempts) {
        attempts++;
        res = await supabase
          .from('procesos_evaluacion')
          .upsert(payload)
          .select('*')
          .single();

        if (!res.error) {
          break; // Inserción exitosa
        }

        const errMsg = String(res.error.message || '').toLowerCase();
        const errCode = String(res.error.code || '');

        // 1. Error de clave foránea en perfil_puesto_id (23503) o sintaxis UUID en lanzado_por (22P02)
        if (errCode === '22P02' && typeof payload.lanzado_por === 'string') {
          const sessionUuid = currentSession?.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(currentSession.id)
            ? currentSession.id
            : null;
          payload.lanzado_por = sessionUuid;
          continue;
        }

        if (errCode === '23503') {
          if (errMsg.includes('lanzado_por')) {
            payload.lanzado_por = null;
          } else {
            payload.perfil_puesto_id = null;
          }
          continue;
        }

        // 2. Colisión de código único (23505)
        if (errCode === '23505' || errMsg.includes('codigo') || errMsg.includes('unique')) {
          payload.codigo = `PROC-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
          continue;
        }

        // 3. Columna inexistente en la tabla de Supabase (42703 o PGRST204)
        if (errCode === '42703' || errCode === 'PGRST204' || errMsg.includes('column') || errMsg.includes('does not exist') || errMsg.includes('schema cache')) {
          const matchCol = res.error.message.match(/column\s+"([^"]+)"/i) ||
                           res.error.message.match(/column\s+'([^']+)'/i) ||
                           res.error.message.match(/Could not find the '([^']+)' column/i);
          if (matchCol && matchCol[1]) {
            const badCol = matchCol[1];
            delete payload[badCol];
            continue;
          }

          // Si no se pudo aislar el nombre exacto, eliminar campos secundarios progresivamente
          if ('fecha_inicio' in payload || 'fecha_fin' in payload) {
            delete payload.fecha_inicio;
            delete payload.fecha_fin;
            continue;
          }
          if ('nivel_dificultad' in payload || 'instrucciones' in payload) {
            delete payload.nivel_dificultad;
            delete payload.instrucciones;
            continue;
          }
          if ('lanzado_por' in payload) {
            delete payload.lanzado_por;
            continue;
          }
          if ('perfil_puesto_id' in payload) {
            delete payload.perfil_puesto_id;
            continue;
          }
        }

        // Otro error no corregible automáticamente
        break;
      }

      // Guardar respaldo de creador real en tabla notificaciones (multi-dispositivo, sin incrementar no leídos)
      if (creatorName && creatorName !== 'Sin asignar') {
        try {
          await supabase.from('notificaciones').insert({
            tipo: 'SISTEMA',
            titulo: 'PROCESS_CREATOR',
            mensaje: creatorName,
            proceso_id: uuid,
            leido: true,
            creado_en: new Date().toISOString()
          });
        } catch {}
      }

      // Guardar respaldo de creador en localStorage (y solo guardar en evaluar_custom_processes si falló Supabase)
      try {
        if (typeof window !== 'undefined') {
          if (creatorName && creatorName !== 'Sin asignar') {
            const rawCreators = localStorage.getItem('evaluar_process_creators') || '{}';
            const creatorsMap = JSON.parse(rawCreators);
            creatorsMap[uuid] = creatorName;
            if (payload.codigo) creatorsMap[payload.codigo] = creatorName;
            localStorage.setItem('evaluar_process_creators', JSON.stringify(creatorsMap));
          }

          if (res && res.error) {
            const raw = localStorage.getItem('evaluar_custom_processes');
            const localList: EvaluationTest[] = raw ? JSON.parse(raw) : [];
            const updated = [{ ...process, id: uuid, launchedBy: creatorName, _offlineOnly: true } as any, ...localList.filter(p => p.id !== uuid)];
            localStorage.setItem('evaluar_custom_processes', JSON.stringify(updated));
          }
        }
      } catch {}

      if (res && res.error) {
        console.warn('[ProcessDataService] Alerta Supabase al crear proceso (respaldo local activo):', res.error.message);
        return { ...process, id: uuid, launchedBy: creatorName };
      }

      return res?.data ? mapRowToProcess(res.data, { [uuid]: creatorName }) : { ...process, id: uuid, launchedBy: creatorName };
    } catch (err) {
      console.warn('[ProcessDataService] Excepción capturada en createProcess:', err);
      return { ...process, id: uuid };
    }
  }
};

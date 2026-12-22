import React, { useEffect, useState } from 'react';
import {
  Rocket,
  BarChart2,
  Users,
  UserCheck,
  Sparkles,
  Search,
  Bell,
  LogOut,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  IdCard,
  FileText,
  ShieldAlert,
  UserX,
  UserCog,
  Menu,
  X
} from 'lucide-react';
import { AuthSession } from '../../types';
import { MainAdminTab } from './AdminDashboard';
import { ProcessModuleFilter } from './EvaluarProcessListView';

interface AdminSidebarProps {
  activeTab: MainAdminTab;
  onSelectTab: (tab: MainAdminTab) => void;
  activeModuleFilter?: ProcessModuleFilter;
  onSelectModuleFilter?: (filter: ProcessModuleFilter) => void;
  session: AuthSession;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
  onOpenArchitecture?: () => void;
  onOpenCandidateView?: () => void;
  onResetProcessDetail?: () => void;
  onOpenNotifications?: () => void;
  unreadNotifications?: number;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeTab,
  onSelectTab,
  activeModuleFilter = 'TODOS',
  onSelectModuleFilter,
  session,
  isDarkMode,
  onToggleDarkMode,
  onLogout,
  onOpenArchitecture,
  onOpenCandidateView,
  onResetProcessDetail,
  onOpenNotifications,
  unreadNotifications = 0
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [analiticaMenuOpen, setAnaliticaMenuOpen] = useState(true);
  const isReclutador = session.role === 'RECLUTADOR' || session.role === 'RECRUITER';
  const effectiveCollapsed = isCollapsed && !mobileOpen;

  const closeMobileMenu = () => setMobileOpen(false);

  // Bloquear scroll del fondo cuando el panel lateral móvil está abierto
  useEffect(() => {
    if (!mobileOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyTouchAction = document.body.style.touchAction;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.touchAction = prevBodyTouchAction;
      window.removeEventListener('resize', handleResize);
    };
  }, [mobileOpen]);

  // Iniciales del usuario
  const userInitials = (session.fullName || 'Tania León')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('') || 'TL';

  return (
    <>
      {/* TOP BAR MÓVIL (< 768px): Mantiene intacta la barra lateral en web/escritorio */}
      <header className="sticky top-0 z-30 flex md:hidden items-center justify-between px-3.5 py-2.5 bg-white/95 dark:bg-[#182044]/95 backdrop-blur-md border-b border-[#DDE2EF] dark:border-[#2A3563] select-none">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-1 rounded-xl text-[#1F2A5E] dark:text-white hover:bg-[#E9EDF6]/70 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            aria-label="Abrir menú de navegación"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-lg font-black tracking-tight text-[#1F2A5E] dark:text-white font-sans flex items-center">
              Evaluar<span className="text-[#2F5BA8] dark:text-[#5B8AE0]">GEA</span>
            </span>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-[#1F2A5E]/10 dark:bg-white/10 text-[#2F5BA8] dark:text-[#5B8AE0]">
              v4.1.2
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isReclutador && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative p-2 rounded-xl text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Notificaciones"
            >
              <Bell className="w-4 h-4 text-[#2F5BA8] dark:text-[#5B8AE0]" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center leading-none">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="p-2 rounded-xl text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/10 cursor-pointer"
            aria-label={isDarkMode ? 'Activar modo claro' : 'Activar modo oscuro'}
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="w-8 h-8 rounded-full bg-[#F28C28] text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs ring-2 ring-white dark:ring-[#182044] cursor-pointer"
            aria-label="Menú de usuario"
          >
            {userInitials}
          </button>
        </div>
      </header>

      {/* BACKDROP MÓVIL PARA CERRAR EL DRAWER */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] md:hidden touch-none overscroll-none"
          onClick={closeMobileMenu}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 h-dvh md:h-screen md:sticky md:top-0 md:z-30 flex flex-col bg-white dark:bg-[#182044] border-r border-[#DDE2EF] dark:border-[#2A3563] transition-all duration-300 select-none overscroll-contain ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
          } ${effectiveCollapsed ? 'w-20' : 'w-72 md:w-64'}`}
      >
        {/* 1. HEADER: BRAND + VERSION + COLLAPSE */}
        <div className="p-4 border-b border-[#DDE2EF]/70 dark:border-[#2A3563]/70 flex items-center justify-between gap-2">
          {!effectiveCollapsed && (
            <div className="flex items-center gap-2">
              <span className="text-xl font-black tracking-tight text-[#1F2A5E] dark:text-white font-sans flex items-center">
                Evaluar<span className="text-[#2F5BA8] dark:text-[#5B8AE0]">GEA</span>
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#1F2A5E]/10 dark:bg-white/10 text-[#2F5BA8] dark:text-[#5B8AE0]">
                v4.1.2
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden md:inline-flex p-1.5 rounded-lg text-[#6B7494] hover:text-[#1F2A5E] dark:hover:text-white hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5 cursor-pointer transition-colors"
            title={isCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
          >
            {isCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={closeMobileMenu}
            className="md:hidden p-1.5 rounded-lg text-[#6B7494] hover:text-[#1F2A5E] dark:hover:text-white hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5 cursor-pointer transition-colors"
            aria-label="Cerrar menú"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2. TENANT SELECTOR: GEA INTERNACIONAL */}
        <div className="p-3 border-b border-[#DDE2EF]/50 dark:border-[#2A3563]/50">
          <button
            type="button"
            className={`w-full flex items-center gap-2 p-2 rounded-xl text-left hover:bg-[#E9EDF6]/50 dark:hover:bg-white/5 transition-colors cursor-pointer ${effectiveCollapsed ? 'justify-center' : 'justify-between'
              }`}
            title="GEA INTERNACIONAL PERÚ"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#1F2A5E] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                GI
              </div>
              {!effectiveCollapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#161C3A] dark:text-white truncate leading-tight">
                    GEA INTERNACIONAL...
                  </p>
                  <p className="text-[10px] text-[#6B7494] dark:text-[#9AA5C4] truncate">
                    Sede Perú Oficial
                  </p>
                </div>
              )}
            </div>
            {!effectiveCollapsed && <ExternalLink className="w-3.5 h-3.5 text-[#6B7494] shrink-0" />}
          </button>
        </div>

        {/* 3. NOTIFICACIONES */}
        {!isReclutador && (
          <div className={`px-3 pt-3 space-y-1 ${effectiveCollapsed ? 'flex justify-center' : ''}`}>
            <button
              type="button"
              onClick={() => {
                onOpenNotifications?.();
                closeMobileMenu();
              }}
              className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/50 dark:hover:bg-white/5 transition-colors cursor-pointer relative ${effectiveCollapsed ? 'w-10 justify-center' : 'w-full'
                }`}
              title="Notificaciones"
            >
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Bell className="w-4 h-4 text-[#2F5BA8]" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center leading-none">
                      {unreadNotifications > 99 ? '99+' : unreadNotifications}
                    </span>
                  )}
                </div>
                {!effectiveCollapsed && <span>Notificaciones</span>}
              </div>
              {!effectiveCollapsed && unreadNotifications === 0 && (
                <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600" />
              )}
            </button>
          </div>
        )}

        {/* 4. SCROLLABLE NAVIGATION ITEMS */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 space-y-4 text-xs font-medium">

          {/* GRUPO 1: SELECCIÓN */}
          <div className="space-y-1">
            {!effectiveCollapsed && (
              <p className="px-3 text-[10px] font-bold text-[#6B7494] uppercase tracking-wider mb-1">
                Selección
              </p>
            )}


            {/* Procesos (Principal) */}
            <div>
              <button
                type="button"
                onClick={() => {
                  onSelectTab('PROCESOS');
                  onSelectModuleFilter?.('MODULO_EVALUACION');
                  onResetProcessDetail?.();
                  closeMobileMenu();
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all cursor-pointer ${activeTab === 'PROCESOS' || activeTab === 'VIRALIZACION' || activeTab === 'TRUST' || activeTab === 'SEGURIDAD'
                    ? 'bg-[#1F2A5E]/10 dark:bg-white/10 text-[#1F2A5E] dark:text-white font-bold shadow-2xs'
                    : 'text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5'
                  } ${effectiveCollapsed ? 'justify-center' : ''}`}
                title="Procesos"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Rocket className="w-4 h-4 shrink-0 text-[#1F2A5E] dark:text-[#5B8AE0]" />
                  {!effectiveCollapsed && <span className="truncate">Procesos</span>}
                </div>
                {!effectiveCollapsed && (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>

              {/* Submenú de Procesos - Solo Módulo de evaluación */}
              {!effectiveCollapsed && (activeTab === 'PROCESOS' || activeTab === 'VIRALIZACION' || activeTab === 'TRUST' || activeTab === 'SEGURIDAD') && (
                <div className="pl-6 pr-2 py-1 space-y-0.5 border-l border-[#DDE2EF] dark:border-[#2A3563] ml-6 my-1">
                  {/* Modulo de evaluación */}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('PROCESOS');
                      onSelectModuleFilter?.('MODULO_EVALUACION');
                      onResetProcessDetail?.();
                      closeMobileMenu();
                    }}
                    className={`w-full text-left py-1 px-2 text-xs transition-all cursor-pointer block ${(activeTab === 'PROCESOS' && activeModuleFilter === 'MODULO_EVALUACION')
                        ? 'border-l-2 border-[#1F2A5E] dark:border-[#5B8AE0] font-bold text-[#1F2A5E] dark:text-[#5B8AE0] -ml-[25px] pl-5'
                        : 'text-[#6B7494] dark:text-[#9AA5C4] hover:text-[#1F2A5E] dark:hover:text-white'
                      }`}
                  >
                    Módulo de evaluación
                  </button>
                </div>
              )}
            </div>

            {/* Perfiles */}
            {!isReclutador && (
              <button
                type="button"
                onClick={() => { onSelectTab('PERFILES'); closeMobileMenu(); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all cursor-pointer ${activeTab === 'PERFILES'
                    ? 'bg-[#1F2A5E] text-white font-bold shadow-xs'
                    : 'text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5'
                  } ${effectiveCollapsed ? 'justify-center' : ''}`}
                title="Perfiles"
              >
                <UserCheck className={`w-4 h-4 shrink-0 ${activeTab === 'PERFILES' ? 'text-white' : 'text-[#2FA58B]'}`} />
                {!effectiveCollapsed && <span>Perfiles</span>}
              </button>
            )}

            {/* Analítica (Con submenú Procesos / Etiquetas - Evaluar v4.1.2) */}
            <div>
              <button
                type="button"
                onClick={() => {
                  onSelectTab('ANALITICA');
                  setAnaliticaMenuOpen(!analiticaMenuOpen);
                  closeMobileMenu();
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all cursor-pointer ${activeTab === 'ANALITICA'
                    ? 'bg-[#1F2A5E]/10 dark:bg-white/10 text-[#1F2A5E] dark:text-white font-bold shadow-2xs'
                    : 'text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5'
                  } ${effectiveCollapsed ? 'justify-center' : ''}`}
                title="Analítica"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BarChart2 className="w-4 h-4 shrink-0 text-[#2F5BA8] dark:text-[#5B8AE0]" />
                  {!effectiveCollapsed && <span className="truncate">Analítica</span>}
                </div>
                {!effectiveCollapsed && (
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${analiticaMenuOpen ? 'rotate-180' : ''}`} />
                )}
              </button>

              {!effectiveCollapsed && analiticaMenuOpen && (
                <div className="pl-6 pr-2 py-1 space-y-0.5 border-l border-[#DDE2EF] dark:border-[#2A3563] ml-6 my-1">
                  <button
                    type="button"
                    onClick={() => { onSelectTab('ANALITICA'); closeMobileMenu(); }}
                    className={`w-full text-left py-1 px-2 text-xs transition-all cursor-pointer block ${activeTab === 'ANALITICA'
                        ? 'border-l-2 border-[#1F2A5E] dark:border-[#5B8AE0] font-bold text-[#1F2A5E] dark:text-[#5B8AE0] -ml-[25px] pl-5'
                        : 'text-[#6B7494] dark:text-[#9AA5C4] hover:text-[#1F2A5E] dark:hover:text-white'
                      }`}
                  >
                    Procesos
                  </button>
                </div>
              )}
            </div>

            {/* Informes */}
            <button
              type="button"
              onClick={() => { onSelectTab('INFORMES'); closeMobileMenu(); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all cursor-pointer ${activeTab === 'INFORMES'
                  ? 'bg-[#1F2A5E] text-white font-bold shadow-xs'
                  : 'text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5'
                } ${effectiveCollapsed ? 'justify-center' : ''}`}
              title="Informes"
            >
              <FileText className={`w-4 h-4 shrink-0 ${activeTab === 'INFORMES' ? 'text-white' : 'text-[#2FA58B]'}`} />
              {!effectiveCollapsed && <span>Informes</span>}
            </button>

            {/* Contratados */}
            {!isReclutador && (
              <button
                type="button"
                onClick={() => { onSelectTab('CONTRATADOS'); closeMobileMenu(); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all cursor-pointer ${activeTab === 'CONTRATADOS'
                    ? 'bg-[#1F2A5E] text-white font-bold shadow-xs'
                    : 'text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5'
                  } ${effectiveCollapsed ? 'justify-center' : ''}`}
                title="Contratados"
              >
                <IdCard className={`w-4 h-4 shrink-0 ${activeTab === 'CONTRATADOS' ? 'text-white' : 'text-[#2FA58B]'}`} />
                {!effectiveCollapsed && <span>Contratados</span>}
              </button>
            )}

            {/* No deseados */}
            {!isReclutador && (
              <button
                type="button"
                onClick={() => { onSelectTab('NO_DESEADOS'); closeMobileMenu(); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all cursor-pointer ${activeTab === 'NO_DESEADOS'
                    ? 'bg-[#1F2A5E] text-white font-bold shadow-xs'
                    : 'text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5'
                  } ${effectiveCollapsed ? 'justify-center' : ''}`}
                title="No deseados"
              >
                <ShieldAlert className={`w-4 h-4 shrink-0 ${activeTab === 'NO_DESEADOS' ? 'text-white' : 'text-rose-500'}`} />
                {!effectiveCollapsed && <span>No deseados</span>}
              </button>
            )}


            {/* Postulantes (Lista General) */}
            <button
              type="button"
              onClick={() => { onSelectTab('POSTULANTES'); closeMobileMenu(); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all cursor-pointer ${activeTab === 'POSTULANTES'
                  ? 'bg-[#1F2A5E] text-white font-bold shadow-xs'
                  : 'text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5'
                } ${effectiveCollapsed ? 'justify-center' : ''}`}
              title="Postulantes"
            >
              <IdCard className={`w-4 h-4 shrink-0 ${activeTab === 'POSTULANTES' ? 'text-white' : 'text-[#2FA58B]'}`} />
              {!effectiveCollapsed && <span>Postulantes</span>}
            </button>

            {/* Administrar Usuarios - Solo SUPER_ADMIN y ADMIN activos */}
            {(session.role === 'SUPER_ADMIN' || session.role === 'ADMIN') && session.isActive !== false && (
              <button
                type="button"
                onClick={() => { onSelectTab('USUARIOS'); closeMobileMenu(); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all cursor-pointer ${activeTab === 'USUARIOS'
                    ? 'bg-[#1F2A5E] text-white font-bold shadow-xs'
                    : 'text-[#6B7494] dark:text-[#9AA5C4] hover:bg-[#E9EDF6]/60 dark:hover:bg-white/5'
                  } ${effectiveCollapsed ? 'justify-center' : ''}`}
                title="Administrar Usuarios"
              >
                <UserCog className={`w-4 h-4 shrink-0 ${activeTab === 'USUARIOS' ? 'text-white' : 'text-[#2F5BA8] dark:text-[#5B8AE0]'}`} />
                {!effectiveCollapsed && <span>Administrar Usuarios</span>}
              </button>
            )}
          </div>
        </div>

        {/* 5. FOOTER: USER PROFILE & ACTIONS */}
        <div className="p-3 border-t border-[#DDE2EF] dark:border-[#2A3563] space-y-2 bg-[#F8FAFC] dark:bg-[#151D3F]">
          <div className={`flex items-center gap-2.5 ${effectiveCollapsed ? 'justify-center' : 'justify-between'}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              {/* User Avatar with Characteristic Orange/Navy */}
              <div className="w-8 h-8 rounded-full bg-[#F28C28] text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs ring-2 ring-white dark:ring-[#182044]">
                {userInitials}
              </div>
              {!effectiveCollapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#161C3A] dark:text-white truncate">
                    {session.fullName || 'Tania León'}
                  </p>
                  <p className="text-[10px] text-[#6B7494] truncate">
                    {session.role === 'SUPER_ADMIN'
                      ? 'Super Administrador'
                      : session.role === 'ADMIN'
                        ? 'Administrador'
                        : session.role === 'ANALISTA_RECLT'
                          ? 'Analista de Reclutamiento'
                          : isReclutador
                            ? 'Reclutador'
                            : 'Líder Selección'}
                  </p>
                </div>
              )}
            </div>

            {!effectiveCollapsed && (
              <div className="flex items-center gap-1">
                {/* Dark mode button */}
                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  className="p-1.5 rounded-lg text-[#6B7494] hover:text-[#1F2A5E] dark:hover:text-white hover:bg-[#E9EDF6]/60 dark:hover:bg-white/10 cursor-pointer"
                  title={isDarkMode ? 'Activar modo claro' : 'Activar modo oscuro'}
                >
                  {isDarkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
                </button>

                {/* Logout button */}
                <button
                  type="button"
                  onClick={() => {
                    closeMobileMenu();
                    onLogout();
                  }}
                  className="p-1.5 rounded-lg text-[#6B7494] hover:text-[#E4572E] hover:bg-rose-50 dark:hover:bg-rose-950/20 cursor-pointer"
                  title="Cerrar sesión"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};

import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, catchError, of, map, throwError, timeout } from 'rxjs';
import { User, AuthResponse, LoginPayload, RegisterPayload } from './auth.models';
import { getRealtimeData, saveRealtimeData, removeRealtimeData, purgeStoredPasswords } from '../storage/local-store.util';
import { generateAvatarSvg } from '../../shared/utils/avatar.util';

const DEFAULT_ADMIN_USER: User = {
  id: 'u-marckv',
  username: 'Marckv',
  email: 'marckvizcarra@basetrack.com',
  fullName: 'Marck Vizcarra',
  // Administrador fantasma de sistema: sin DNI operativo (CLAUDE.md §3.1)
  document_id: '',
  role: 'ADMIN',
  shift: 'ADMIN',
  avatarUrl: generateAvatarSvg('Marck Vizcarra', 'ADMIN')
};

const DEFAULT_MAINTENANCE_USER: User = {
  id: 'u-mantenimiento',
  username: 'mantenimiento',
  email: 'mantenimiento@basetrack.com',
  fullName: 'Personal de Mantenimiento',
  document_id: '',
  role: 'MAINTENANCE',
  shift: 'GENERAL',
  avatarUrl: generateAvatarSvg('Mantenimiento', 'MAINTENANCE')
};

// Registro local de perfiles (nombre, rol, avatar) para mostrar el personal sin conexión. Nunca contiene contraseñas.
const OFFICIAL_USERS_LIST: User[] = [
  DEFAULT_ADMIN_USER,
  DEFAULT_MAINTENANCE_USER
];

const INITIAL_USERS_REGISTRY: Record<string, User> = {};
for (const u of OFFICIAL_USERS_LIST) {
  INITIAL_USERS_REGISTRY[u.username.toLowerCase()] = u;
  if (u.email) {
    INITIAL_USERS_REGISTRY[u.email.toLowerCase()] = u;
  }
  if (u.document_id) {
    INITIAL_USERS_REGISTRY[u.document_id] = u;
  }
}
INITIAL_USERS_REGISTRY['admin'] = DEFAULT_ADMIN_USER;
INITIAL_USERS_REGISTRY['marckv'] = DEFAULT_ADMIN_USER;
INITIAL_USERS_REGISTRY['mantenimiento'] = DEFAULT_MAINTENANCE_USER;

import { getApiBaseUrl } from '../constants/api.config';
import { isNetworkError, serverErrorMessage } from '../../shared/utils/http-error.util';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private get apiUrl(): string {
    return `${getApiBaseUrl()}/auth`;
  }

  // Reactive State Signals - NULL BY DEFAULT, no auto-login without valid token
  private tokenSignal = signal<string | null>(this.getStoredToken());
  private currentUserSignal = signal<User | null>(this.getStoredUser());

  public currentUser = computed(() => this.currentUserSignal());
  public isAuthenticated = computed(() => !!this.tokenSignal());
  public isAdmin = computed(() => {
    const u = this.currentUserSignal();
    if (!u) return false;
    return (
      u.role === 'ADMIN' ||
      u.username?.toLowerCase() === 'marckv' ||
      u.username?.toLowerCase() === 'admin'
    );
  });
  public isSupervisor = computed(() => this.isAdmin() || this.currentUserSignal()?.role === 'SUPERVISOR');
  public isMaintenance = computed(() => this.currentUserSignal()?.role === 'MAINTENANCE');

  constructor() {
    purgeStoredPasswords();
    this.ensureRegistryInitialized();
    if (this.tokenSignal()) {
      this.refreshCurrentUser().subscribe();
    }
  }

  private ensureRegistryInitialized(): void {
    const existing = getRealtimeData<Record<string, User>>('users_registry', {});
    const hasOldUsers = Object.keys(existing).some(k => k.includes('klisman') || k.includes('71209033') || k.includes('walterq') || k.includes('carlosp') || k.includes('victora'));
    let updated: Record<string, User> = {};
    if (hasOldUsers || !existing['marckv']) {
      updated = { ...INITIAL_USERS_REGISTRY };
    } else {
      updated = { ...INITIAL_USERS_REGISTRY, ...existing };
    }
    updated['admin'] = DEFAULT_ADMIN_USER;
    updated['marckv'] = DEFAULT_ADMIN_USER;
    delete updated['91209966'];
    delete updated['klismanv'];
    delete updated['71209033'];
    saveRealtimeData('users_registry', updated, { skipBroadcast: true });
  }

  private getUserFromRegistry(usernameOrEmailOrDni: string): User | null {
    if (!usernameOrEmailOrDni) return null;
    const key = usernameOrEmailOrDni.trim().toLowerCase();
    if (['admin', 'marckv'].includes(key)) {
      return DEFAULT_ADMIN_USER;
    }
    const registry = getRealtimeData<Record<string, User>>('users_registry', INITIAL_USERS_REGISTRY);

    if (registry[key]) return registry[key];

    for (const u of Object.values(registry)) {
      if (
        u.username?.toLowerCase() === key ||
        u.email?.toLowerCase() === key ||
        u.document_id === key
      ) {
        return u;
      }
    }
    return null;
  }

  private saveUserToRegistry(user: User): void {
    if (!user || !user.username) return;
    const registry = getRealtimeData<Record<string, User>>('users_registry', INITIAL_USERS_REGISTRY);
    const key = user.username.toLowerCase();
    registry[key] = { ...registry[key], ...user };

    if (user.email) {
      registry[user.email.toLowerCase()] = registry[key];
    }
    if (user.document_id) {
      registry[user.document_id] = registry[key];
    }
    if (key === 'marckv') {
      registry['admin'] = registry[key];
      // Marckv es un usuario de sistema: nunca se registra como operador (CLAUDE.md §3.1)
      delete registry['operador_bombas'];
    }

    saveRealtimeData('users_registry', registry);
  }

  login(payload: LoginPayload): Observable<AuthResponse> {
    const cleanUsername = (payload.username || '').trim();
    const cleanPassword = (payload.password || '').trim();

    if (!cleanUsername || !cleanPassword) {
      return throwError(() => new Error('Por favor ingrese su usuario y contraseña'));
    }

    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, { username: cleanUsername, password: cleanPassword }).pipe(
      timeout(5000),
      tap(res => {
        if (res.success && res.token && res.user) {
          this.saveUserToRegistry(res.user);
          this.setSession(res.token, res.user);
        }
      }),
      catchError(err => {
        // If server responded with an authentication rejection (401 or 400), NEVER bypass credentials!
        if (err?.status === 401 || err?.status === 400) {
          const msg = err.error?.message || 'Usuario o contraseña incorrectos';
          return throwError(() => new Error(msg));
        }

        // Las credenciales solo las valida el servidor. Antes, si el servidor no respondía a tiempo,
        // se aceptaban contraseñas guardadas en el dispositivo (o el DNI, o una clave por defecto),
        // lo que permitía entrar sin credenciales válidas. Las sesiones ya abiertas siguen funcionando sin red.
        console.warn('[AuthService] Servidor no disponible durante el inicio de sesión:', err);
        return throwError(() => new Error('No se pudo conectar con el servidor. Verifique la conexión e intente nuevamente.'));
      })
    );
  }

  register(payload: RegisterPayload): Observable<any> {
    const newUser: User = {
      id: `u-${Date.now()}`,
      username: payload.username,
      email: payload.email,
      fullName: payload.fullName,
      role: (payload.role as any) || 'OPERATOR',
      shift: (payload.shift as any) || 'G1',
      avatarUrl: generateAvatarSvg(payload.fullName || payload.username, payload.role, payload.shift)
    };

    return this.http.post(`${this.apiUrl}/register`, payload).pipe(
      tap(() => this.saveUserToRegistry(newUser)),
      catchError((err) => {
        // Solo sin red se admite el registro local; un rechazo del servidor (400/403/409) se informa
        if (!isNetworkError(err)) {
          return throwError(() => new Error(serverErrorMessage(err, 'El servidor rechazó el registro del usuario.')));
        }
        this.saveUserToRegistry(newUser);
        return of({ success: true, message: 'Usuario registrado localmente' });
      })
    );
  }

  logout(): void {
    // Clear active session signals and auth token completely
    this.currentUserSignal.set(null);
    this.tokenSignal.set(null);
    removeRealtimeData('token');
    removeRealtimeData('user');
    // Note: users_registry is preserved so personalized avatars and staff roster are retained upon re-login
    this.router.navigate(['/auth/login']);
  }

  getToken(): string | null {
    return this.tokenSignal();
  }

  updateProfile(updates: Partial<User>): Observable<{ success: boolean; message: string; user: User }> {
    const current = this.currentUserSignal() || this.getUserFromRegistry('marckv') || DEFAULT_ADMIN_USER;
    const updatedUser: User = {
      ...current,
      ...updates
    };

    // 1. Immediately update reactive signals and real-time persistent storage
    this.setLocalUser(updatedUser);
    this.saveUserToRegistry(updatedUser);

    // 2. Synchronize with crew members cache
    this.syncWithCrewCache(updatedUser);

    // 3. Send to backend API
    return this.http.put<any>(`${this.apiUrl}/profile`, updates).pipe(
      tap((res) => {
        if (res && res.user) {
          this.setLocalUser(res.user);
          this.saveUserToRegistry(res.user);
        }
      }),
      map((res) => ({
        success: true,
        message: res?.message || 'Perfil y fotografía actualizados exitosamente',
        user: res?.user || updatedUser
      })),
      catchError((err) => {
        if (!isNetworkError(err)) {
          // El servidor rechazó el cambio: se revierte el estado local y se informa el motivo
          this.setLocalUser(current);
          this.syncWithCrewCache(current);
          this.refreshCurrentUser().subscribe();
          return throwError(() => new Error(serverErrorMessage(err, 'El servidor rechazó la actualización del perfil.')));
        }
        return of({
          success: true,
          message: 'Perfil y fotografía guardados en tiempo real (almacenamiento persistente)',
          user: updatedUser
        });
      })
    );
  }

  changePassword(data: { currentPassword?: string; newPassword: string }): Observable<{ success: boolean; message: string }> {
    return this.http.put<any>(`${this.apiUrl}/change-password`, data).pipe(
      tap(res => {
        // El servidor invalida los tokens previos (token_version) y devuelve uno nuevo para esta terminal
        // La contraseña ya no es temporal: se actualiza también el registro local de perfiles,
        // que al recargar se combina sobre el usuario guardado y volvería a exigir el cambio
        if (res?.token) {
          this.adoptRefreshedToken(res.token, { mustChangePassword: false });
        } else {
          const user = this.currentUserSignal();
          if (user?.mustChangePassword) this.setLocalUser({ ...user, mustChangePassword: false });
        }
      }),
      map(res => ({
        success: true,
        message: res?.message || 'Contraseña actualizada con éxito'
      })),
      catchError(err => {
        // If server actively returned an error status (400, 401, 403), do not mask it!
        if (err?.status === 400 || err?.status === 401 || err?.status === 403) {
          const msg = err.error?.message || 'No se pudo actualizar la contraseña. Verifique su clave actual.';
          return throwError(() => new Error(msg));
        }

        // El cambio de contraseña exige el servidor: nunca se guarda una copia en el dispositivo
        return throwError(() => new Error('No se pudo conectar con el servidor. La contraseña no se cambió.'));
      })
    );
  }

  setLocalUser(user: User): void {
    this.currentUserSignal.set(user);
    saveRealtimeData('user', user);
    this.saveUserToRegistry(user);
  }

  refreshCurrentUser(): Observable<User | null> {
    return this.http.get<{ success: boolean; user: User }>(`${this.apiUrl}/me`).pipe(
      timeout(3500),
      map(res => {
        if (res.success && res.user) {
          this.currentUserSignal.set(res.user);
          this.saveUserToRegistry(res.user);
          saveRealtimeData('user', res.user, { skipBroadcast: true });
          return res.user;
        }
        return null;
      }),
      catchError(() => of(this.currentUserSignal()))
    );
  }

  /**
   * Reemplaza el token de la sesión actual por uno reemitido por el servidor tras incrementar
   * token_version del propio usuario (cambio o restablecimiento de su contraseña).
   */
  adoptRefreshedToken(token: string, userPatch?: Partial<User>): void {
    const user = this.currentUserSignal();
    if (!user) return;
    this.setSession(token, userPatch ? { ...user, ...userPatch } : user);
  }

  private setSession(token: string, user: User): void {
    this.tokenSignal.set(token);
    this.currentUserSignal.set(user);
    saveRealtimeData('token', token);
    saveRealtimeData('user', user);
    this.saveUserToRegistry(user);
  }

  public isTokenExpired(token: string): boolean {
    if (!token) return true;
    if (token.startsWith('btk_')) return false;
    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
        if (payload.exp && payload.exp * 1000 < Date.now()) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  private getStoredToken(): string | null {
    const token = getRealtimeData<string | null>('token', null);
    // Erase old insecure demo tokens or expired tokens
    if (!token || token === 'demo_basetrack_token' || this.isTokenExpired(token)) {
      removeRealtimeData('token');
      removeRealtimeData('user');
      return null;
    }
    return token;
  }

  private getStoredUser(): User | null {
    const token = this.getStoredToken();
    if (!token) {
      removeRealtimeData('user');
      return null;
    }

    const stored = getRealtimeData<User | null>('user', null);
    if (!stored || !stored.username) return null;

    const registry = getRealtimeData<Record<string, User>>('users_registry', INITIAL_USERS_REGISTRY);
    const regUser = registry[stored.username.toLowerCase()];
    const user = regUser ? { ...stored, ...regUser } : stored;

    if (user) {
      const uLower = (user.username || '').toLowerCase();
      if (user.role === 'ADMIN' || uLower === 'marckv' || uLower === 'admin') {
        user.document_id = '';
      } else if (!user.document_id) {
        if (typeof localStorage !== 'undefined') {
          try {
            const crew = JSON.parse(localStorage.getItem('basetrack_crew_members') || '[]');
            const found = crew.find((m: any) => m.name && m.name.toLowerCase().trim() === user.fullName?.toLowerCase().trim());
            if (found && found.document_id) {
              user.document_id = found.document_id;
            }
          } catch {}
        }
      }

      if (user.shift) {
        const s = user.shift as string;
        if (s === 'GUARDIA_A') user.shift = 'G1';
        else if (s === 'GUARDIA_B') user.shift = 'G2';
        else if (s === 'GUARDIA_C') user.shift = 'G3';
        else if (s === 'GUARDIA_D') user.shift = 'G4';
      }
      saveRealtimeData('user', user);
    }
    return user;
  }

  private syncWithCrewCache(user: User): void {
    try {
      if (user.role === 'ADMIN') {
        return; // System Administrator is not an in-pit crew member
      }
      const crewList = getRealtimeData<any[]>('crew_members', []);
      if (crewList && crewList.length > 0) {
        let changed = false;
        const updatedCrew = crewList.map(member => {
          if (
            (user.fullName && member.name?.toLowerCase() === user.fullName?.toLowerCase()) ||
            (user.document_id && member.document_id === user.document_id)
          ) {
            changed = true;
            let sCode = (user.shift || member.shift_code) as string;
            if (sCode === 'GUARDIA_A') sCode = 'G1';
            else if (sCode === 'GUARDIA_B') sCode = 'G2';
            else if (sCode === 'GUARDIA_C') sCode = 'G3';
            else if (sCode === 'GUARDIA_D') sCode = 'G4';

            return {
              ...member,
              avatar_url: user.avatarUrl || member.avatar_url,
              name: user.fullName || member.name,
              document_id: user.document_id || member.document_id,
              shift_code: sCode,
              radio_channel: user.radio_channel || member.radio_channel,
              phone_extension: user.phone_extension || member.phone_extension,
              primary_role: user.primary_role || member.primary_role
            };
          }
          return member;
        });

        if (changed) {
          saveRealtimeData('crew_members', updatedCrew);
        }
      }
    } catch {
      // Ignore sync error
    }
  }
}

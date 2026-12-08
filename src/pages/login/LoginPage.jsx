import React, { useState } from 'react';
import { useAppNavigate } from '../../context/NavigationFeedbackContext';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { isFiscalUser } from '../../utils/userRoles';

const LoginBackground = React.memo(() => (
  <div className="absolute inset-0 z-0">
    <div className="w-full h-full bg-slate-900">
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.07]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.8" />
          </pattern>
          <pattern id="dots" width="80" height="80" patternUnits="userSpaceOnUse">
            <circle cx="40" cy="40" r="1.5" fill="white" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
        <rect width="100%" height="100%" fill="url(#dots)" />
      </svg>
    </div>
    <div className="absolute inset-0 bg-primary/40 mix-blend-multiply"></div>
  </div>
));


const Login = () => {
  const { login } = useAuth();
  const navigate = useAppNavigate();

  const [focusedInput, setFocusedInput] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState(null);
  const [savedUsername, setSavedUsername] = useState(() => {
    try { return localStorage.getItem('remembered-login-username') || ''; } catch { return ''; }
  });
  const [savedName, setSavedName] = useState(() => {
    try { return localStorage.getItem('remembered-login-name') || ''; } catch { return ''; }
  });
  const [usingSavedAccount, setUsingSavedAccount] = useState(() => {
    try { return Boolean(localStorage.getItem('remembered-login-username')); } catch { return false; }
  });
  const [rememberUsername, setRememberUsername] = useState(false);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    defaultValues: {
      username: savedUsername,
      password: ''
    }
  });

  const onSubmit = async (data) => {
    setLoginError(null);
    setIsLoading(true);
    try {
      const result = await login(data.username.trim(), data.password.trim());
      try {
        if (usingSavedAccount || rememberUsername) {
          localStorage.setItem('remembered-login-username', data.username.trim());
          localStorage.setItem('remembered-login-name', result.user?.nombre_razonsocial || '');
        } else {
          localStorage.removeItem('remembered-login-username');
          localStorage.removeItem('remembered-login-name');
        }
      } catch { /* El acceso sigue funcionando si el almacenamiento no está disponible. */ }
      toast.success('¡Bienvenido!');
      navigate(isFiscalUser(result.user) ? '/reports' : '/dashboard');
    } catch (error) {
      const errorMsg = error.message || 'Error al iniciar sesión';
      setLoginError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const getIconClass = (inputId) => {
    return focusedInput === inputId ? 'text-primary' : 'text-on-surface-variant';
  };

  return (
    <main className="min-h-[100dvh] w-full relative flex items-center justify-center overflow-hidden font-body-md bg-surface">

      {/* Premium Full-Screen Background - Memoized */}
      <LoginBackground />

      {/* Floating Glassmorphism Card */}
      <section className="relative z-10 w-full max-w-[380px] px-4 animate-in zoom-in-95 fade-in duration-700">

        <div className="bg-white/95 backdrop-blur-2xl border border-white/50 p-5 sm:p-6 rounded-2xl shadow-2xl">

          <div className="mb-6 text-center flex flex-col items-center">
            {/* Elegant Logo Container */}
            <div className="w-14 h-14 mb-3 bg-white rounded-xl flex items-center justify-center border border-outline-variant shadow-sm overflow-hidden">
              <img src="/logo-192.png" alt="Logo" className="w-full h-full object-contain" />
            </div>

            <h2 className="font-headline-sm text-2xl font-bold mb-0.5 tracking-tight text-on-surface">
              Bienvenido
            </h2>
            <p className="text-xs text-on-surface-variant font-medium">Acceso al portal de control</p>
          </div>

          <form className="space-y-5 w-full" onSubmit={handleSubmit(onSubmit)} noValidate>

            {/* Mensaje de Error de Login */}
            {loginError && (
              <div className="bg-error/10 border-l-[3px] border-error px-3 py-2 rounded-r flex items-start gap-2 mb-4 animate-in fade-in slide-in-from-top-2">
                <span className="material-symbols-outlined text-error text-[16px] mt-0.5" translate="no">error</span>
                <p className="text-[11px] text-error font-medium leading-tight">
                  {loginError}
                </p>
              </div>
            )}



            {/* Inputs Container */}
            <div className="space-y-3.5">
              {usingSavedAccount && (
                <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Cuenta guardada</p>
                  <p className="mt-1 break-words text-sm font-bold text-on-surface">{savedName || savedUsername}</p>
                  <button type="button" className="mt-2 text-xs font-bold text-primary underline" onClick={() => {
                    setUsingSavedAccount(false);
                    setValue('username', '');
                    setValue('password', '');
                    setLoginError(null);
                  }}>Ingresar con otra cuenta</button>
                  <button type="button" className="ml-4 mt-2 text-xs text-on-surface-variant underline" onClick={() => {
                    try {
                      localStorage.removeItem('remembered-login-username');
                      localStorage.removeItem('remembered-login-name');
                    } catch { /* Sin almacenamiento disponible. */ }
                    setSavedUsername('');
                    setSavedName('');
                    setUsingSavedAccount(false);
                    setValue('username', '');
                    setValue('password', '');
                    setLoginError(null);
                  }}>Olvidar cuenta</button>
                </div>
              )}
              <div className={`group ${usingSavedAccount ? 'hidden' : ''}`}>
                <label className="text-[9px] font-bold text-on-surface-variant uppercase tracking-wider mb-1 block ml-1 transition-colors group-focus-within:text-primary" htmlFor="username">
                  Usuario, Correo o DNI/RUC
                </label>
                <div className="relative flex items-center">
                  <span translate="no" className={`material-symbols-outlined absolute left-3 text-[18px] transition-colors ${getIconClass('username')}`}>
                    person
                  </span>
                  <input
                    id="username"
                    type="text"
                    {...register("username", {
                      required: "Este campo es requerido",
                      setValueAs: v => v?.trim()
                    })}
                    className={`w-full h-10 pl-9 pr-3 bg-surface-container-lowest hover:bg-white focus:bg-white border ${errors.username ? 'border-error focus:border-error focus:ring-error' : 'border-outline-variant/80 focus:border-primary focus:ring-primary'} focus:ring-1 rounded-lg outline-none transition-all text-sm font-medium text-on-surface placeholder:text-on-surface-variant/50 shadow-sm`}
                    placeholder="ej. admin o 76543210"
                    onFocus={() => setFocusedInput('username')}
                    onBlur={(e) => {
                      register('username').onBlur(e);
                      setFocusedInput(null);
                    }}
                    autoFocus={!usingSavedAccount}
                    autoComplete="username"
                  />
                </div>
                {errors.username && <p className="text-error text-[10px] mt-1 ml-1 font-medium">{errors.username.message}</p>}
              </div>

              <div className="group">
                <label className="text-[9px] font-bold text-on-surface-variant uppercase tracking-wider mb-1 block ml-1 transition-colors group-focus-within:text-primary" htmlFor="password">
                  Contraseña o PIN
                </label>
                <div className="relative flex items-center">
                  <span translate="no" className={`material-symbols-outlined absolute left-3 text-[18px] transition-colors ${getIconClass('password')}`}>
                    lock
                  </span>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    {...register("password", {
                      required: "La contraseña es requerida",
                      setValueAs: v => v?.trim()
                    })}
                    className={`w-full h-10 pl-9 pr-10 bg-surface-container-lowest hover:bg-white focus:bg-white border ${errors.password ? 'border-error focus:border-error focus:ring-error' : 'border-outline-variant/80 focus:border-primary focus:ring-primary'} focus:ring-1 rounded-lg outline-none transition-all text-sm font-medium text-on-surface placeholder:text-on-surface-variant/50 shadow-sm tracking-wider`}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    autoFocus={usingSavedAccount}
                    onFocus={() => setFocusedInput('password')}
                    onBlur={(e) => {
                      register('password').onBlur(e);
                      setFocusedInput(null);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 text-on-surface-variant hover:text-on-surface transition-colors focus:outline-none flex items-center justify-center p-1"
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  >
                    <span className="material-symbols-outlined text-[18px]" translate="no">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                {errors.password && <p className="text-error text-[10px] mt-1 ml-1 font-medium">{errors.password.message}</p>}
              </div>
            </div>

            {!usingSavedAccount && (
              <label className="flex items-center gap-2 text-xs text-on-surface-variant">
                <input type="checkbox" checked={rememberUsername} onChange={e => setRememberUsername(e.target.checked)} className="accent-primary" />
                Recordar usuario en este dispositivo
              </label>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full h-10 bg-primary hover:bg-primary-fixed-variant text-white font-bold rounded-lg transition-all shadow-sm hover:shadow flex items-center justify-center gap-2 mt-2 ${isLoading ? 'opacity-70 cursor-not-allowed' : 'active:scale-[0.98]'}`}
            >
              <span className="text-xs tracking-wide">{isLoading ? 'Autenticando...' : 'Iniciar Sesión'}</span>
              {!isLoading && <span className="material-symbols-outlined text-[16px]" translate="no">arrow_forward</span>}
            </button>

          </form>

        </div>

        {/* Footer removed per user request */}
      </section>
    </main>
  );
};

export default Login;

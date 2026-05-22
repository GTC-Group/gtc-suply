import sys
import re

with open('frontend/src/pages/auth/Login.jsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Mover a logo e o GTC sys para o topo e centralizar no container
# Vamos tirar o login-header de dentro do login-form-side e colocar direto no login-container
# para que possamos posicioná-lo com position: absolute.
# Ou colocar o login-header dentro de login-container antes de login-form-side.

content = content.replace('''      <div className="login-form-side">
        <div className="login-header">
          <div className="login-logo">
            <img src={logoImg} alt="GTC Software Logo" />
          </div>
          <h1 className="login-brand">GTC Sys</h1>
        </div>''', '''      {/* Header sobreposto no meio */}
      <div className="login-header-overlay">
        <div className="login-logo">
          <img src={logoImg} alt="GTC Software Logo" />
        </div>
      </div>
      
      <div className="login-form-side">
        <div className="login-header-title">
          <h1 className="login-brand">GTC Sys</h1>
        </div>''')

with open('frontend/src/pages/auth/Login.jsx', 'w', encoding='utf-8') as f:
    f.write(content)

with open('frontend/src/pages/auth/Login.css', 'r', encoding='utf-8') as f:
    css_content = f.read()

# Substituir o estilo do container
css_content = re.sub(r'\.login-container\s*{[^}]*}', '''\.login-container {
  display: flex;
  width: 1000px;
  max-width: 95vw;
  height: 600px;
  max-height: 90vh;
  border-radius: var(--radius-2xl);
  overflow: hidden;
  box-shadow: 0 32px 64px rgba(0, 0, 0, 0.4), 
              inset 0 1px 0 rgba(255, 255, 255, 0.1);
  background: var(--glass-bg);
  backdrop-filter: blur(24px) saturate(1.2);
  -webkit-backdrop-filter: blur(24px) saturate(1.2);
  position: relative;
}''', css_content, flags=re.MULTILINE)

# Substituir login-form-side
css_content = re.sub(r'\.login-form-side\s*{[^}]*}', '''\.login-form-side {
  flex: 1;
  padding: var(--space-10) var(--space-12);
  display: flex;
  flex-direction: column;
  justify-content: center;
  position: relative;
  /* background-color removido para assumir o glass do container */
  color: rgba(255, 255, 255, 0.95);
}''', css_content, flags=re.MULTILINE)

# Adicionar header overlay
css_content = css_content.replace('.login-header {', '''.login-header-overlay {
  position: absolute;
  top: var(--space-8);
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
  pointer-events: none;
}

.login-header-title {
  text-align: center;
  margin-bottom: var(--space-8);
  margin-top: var(--space-16);
}

.login-header {''')

# Substituir cores dos inputs para o modo dark/glass
css_content = css_content.replace('''/* Override input colors para fundo claro (bege) */
.login-form-side .input-field {
  background: rgba(255, 255, 255, 0.5);
  border: 1px solid rgba(0, 44, 73, 0.2); /* Borda no tom primary com alfa */
  color: var(--text-main);
}

.login-form-side .input-field:focus {
  background: #ffffff;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(0, 44, 73, 0.1);
}

.login-form-side .input-label {
  color: var(--text-secondary);
}

.login-form-side .input-label-float,
.login-form-side .input-field:focus + .input-label,
.login-form-side .input-field:not(:placeholder-shown) + .input-label {
  color: var(--primary);
}''', '''/* Cores dos inputs para o fundo glass */
.login-form-side .input-field {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: rgba(255, 255, 255, 0.95);
}

.login-form-side .input-field:focus {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.3);
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.06);
}

.login-form-side .input-label {
  color: rgba(255, 255, 255, 0.45);
}

.login-form-side .input-label-float,
.login-form-side .input-field:focus + .input-label,
.login-form-side .input-field:not(:placeholder-shown) + .input-label {
  color: rgba(255, 255, 255, 0.7);
}''')

# Substituir a marca
css_content = re.sub(r'\.login-brand\s*{[^}]*}', '''\.login-brand {
  font-family: var(--font-display);
  font-size: var(--text-3xl);
  font-weight: var(--font-bold);
  color: rgba(255, 255, 255, 0.95);
  letter-spacing: -0.02em;
}''', css_content)


with open('frontend/src/pages/auth/Login.css', 'w', encoding='utf-8') as f:
    f.write(css_content)

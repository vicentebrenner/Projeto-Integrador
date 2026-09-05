// Lógica de "conta" compartilhada entre as duas páginas de perfil
// (músico e gestor). O HTML dos dois formulários é idêntico nas duas
// páginas, e o JS estava duplicado quase byte a byte em perfil-musico.js
// e perfil-gestor.js. Cada página chama estas funções de dentro do seu
// próprio DOMContentLoaded, depois que showSnackbar/getApiUrl (utils.js)
// e usuarioLogado já existem.
/* exported inicializarEstadosCidades, inicializarExclusaoConta, inicializarAlterarSenha */

function inicializarEstadosCidades(mensagemErroEstados) {
    const selectEstado = document.getElementById('perfilEstado');
    const selectCidade = document.getElementById('perfilCidade');

    async function carregarEstados() {
        if (!selectEstado) return;
        try {
            const res = await fetch('https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome');
            const estados = await res.json();
            estados.forEach(uf => {
                const option = document.createElement('option');
                option.value = uf.sigla;
                option.textContent = uf.nome;
                selectEstado.appendChild(option);
            });
        } catch (error) {
            logger.error('Erro ao carregar estados:', error);
            showSnackbar(mensagemErroEstados, 'error');
        }
    }

    async function carregarCidades(uf, cidadeSelecionada = null) {
        if (!selectCidade || !uf) return;
        selectCidade.innerHTML = '<option value="">Carregando...</option>';
        selectCidade.disabled = true;
        try {
            const res = await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`);
            const cidades = await res.json();
            selectCidade.innerHTML = '<option value="">Selecione a cidade...</option>';
            cidades.forEach(cidade => {
                const option = document.createElement('option');
                option.value = cidade.nome;
                option.textContent = cidade.nome;
                selectCidade.appendChild(option);
            });
            selectCidade.disabled = false;

            if (cidadeSelecionada) {
                selectCidade.value = cidadeSelecionada;
            }
        } catch (error) {
            logger.error('Erro ao carregar cidades:', error);
            selectCidade.innerHTML = '<option value="">Erro ao carregar</option>';
        }
    }

    if (selectEstado) {
        selectEstado.addEventListener('change', (e) => {
            const uf = e.target.value;
            if (uf) {
                carregarCidades(uf);
            } else {
                selectCidade.innerHTML = '<option value="">Selecione o estado primeiro...</option>';
                selectCidade.disabled = true;
            }
        });
        carregarEstados();
    }

    // carregarPerfil(), in each page's own script, calls this directly once
    // the saved profile data comes back, to pre-select the stored city.
    window.carregarCidades = carregarCidades;
}

function inicializarExclusaoConta(usuarioLogado) {
    const btnExcluirConta = document.getElementById("btnExcluirConta");
    const modalExcluirConta = document.getElementById("modalExcluirConta");
    const closeModalExcluir = document.getElementById("closeModalExcluir");
    const cancelarExclusaoBtn = document.getElementById("cancelarExclusaoBtn");
    const formExcluirConta = document.getElementById("formExcluirConta");

    let cacheSenhaExclusao = '';

    const fecharModalExcluir = () => {
        modalExcluirConta.style.display = "none";
        if (formExcluirConta) formExcluirConta.reset();
        cacheSenhaExclusao = '';
    };

    if (btnExcluirConta && modalExcluirConta) {
        btnExcluirConta.addEventListener("click", () => {
            modalExcluirConta.style.display = "block";
        });

        closeModalExcluir.addEventListener("click", fecharModalExcluir);
        if (cancelarExclusaoBtn) cancelarExclusaoBtn.addEventListener("click", fecharModalExcluir);

        // Cache do campo de senha (mesmo fix do Chrome)
        const senhaExclusaoInput = document.getElementById("senhaExclusao");
        if (senhaExclusaoInput) {
            senhaExclusaoInput.addEventListener('input', e => cacheSenhaExclusao = e.target.value);
        }

        window.addEventListener("click", (e) => {
            if (e.target === modalExcluirConta) {
                fecharModalExcluir();
            }
        });

        formExcluirConta.addEventListener("submit", async (e) => {
            e.preventDefault();
            const senha = document.getElementById("senhaExclusao").value || cacheSenhaExclusao;

            if (!senha) {
                showSnackbar('Por favor, informe sua senha para confirmar a exclusão.', 'error');
                return;
            }

            const btnExcluirConfirmar = formExcluirConta.querySelector('button[type="submit"]');
            if (btnExcluirConfirmar) btnExcluirConfirmar.disabled = true;

            try {
                const token = localStorage.getItem('authToken');
                const response = await fetch(getApiUrl(`/api/usuarios/${usuarioLogado.id}`), {
                    method: "DELETE",
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ senha })
                });

                if (response.ok) {
                    fecharModalExcluir();
                    showSnackbar('Conta excluída com sucesso.', 'success');
                    setTimeout(() => {
                        localStorage.removeItem('usuarioLogado');
                        localStorage.removeItem('authToken');
                        window.location.href = 'index.html';
                    }, 2000);
                } else {
                    const errorText = await response.text();
                    if (response.status === 401 || (errorText && errorText.includes('incorreta'))) {
                        showSnackbar('Senha incorreta. Tente novamente.', 'error');
                    } else if (response.status === 404) {
                        showSnackbar('Conta não encontrada. Tente fazer login novamente.', 'error');
                    } else if (response.status >= 500) {
                        showSnackbar('Erro no servidor. Pode haver dados vinculados (bandas). Tente novamente.', 'error');
                    } else {
                        showSnackbar('Não foi possível excluir a conta. Tente novamente.', 'error');
                    }
                }
            } catch (error) {
                logger.error("Erro ao excluir conta:", error);
                showSnackbar('Erro de conexão. Verifique sua internet e tente novamente.', 'error');
            } finally {
                if (btnExcluirConfirmar) btnExcluirConfirmar.disabled = false;
            }
        });
    }
}

function inicializarAlterarSenha(usuarioLogado) {
    const formContaSenha = document.getElementById('formContaSenha');
    if (!formContaSenha) return;

    let cacheSenhaAtual = '';
    let cacheNovaSenha = '';
    let cacheConfirmaSenha = '';

    document.getElementById('senhaAtual').addEventListener('input', e => cacheSenhaAtual = e.target.value);
    document.getElementById('novaSenha').addEventListener('input', e => cacheNovaSenha = e.target.value);
    document.getElementById('confirmaSenha').addEventListener('input', e => cacheConfirmaSenha = e.target.value);

    formContaSenha.addEventListener('submit', async function (e) {
        e.preventDefault();

        // Usar os valores capturados em tempo real, caso algo limpe os inputs no submit
        const senhaAtual = document.getElementById('senhaAtual').value || cacheSenhaAtual;
        const novaSenha = document.getElementById('novaSenha').value || cacheNovaSenha;
        const confirmaSenha = document.getElementById('confirmaSenha').value || cacheConfirmaSenha;

        // Validações client-side antes de enviar ao servidor
        if (!senhaAtual) {
            showSnackbar('Por favor, informe sua senha atual.', 'error');
            return;
        }
        if (!novaSenha) {
            showSnackbar('Por favor, informe a nova senha.', 'error');
            return;
        }
        if (!confirmaSenha) {
            showSnackbar('Por favor, confirme a nova senha.', 'error');
            return;
        }
        if (novaSenha !== confirmaSenha) {
            showSnackbar('As senhas não coincidem. Verifique e tente novamente.', 'error');
            return;
        }
        if (novaSenha === senhaAtual) {
            showSnackbar('A nova senha não pode ser igual à senha atual.', 'error');
            return;
        }

        const btnAlterarSenha = formContaSenha.querySelector('button[type="submit"]');
        if (btnAlterarSenha) btnAlterarSenha.disabled = true;

        try {
            const token = localStorage.getItem('authToken');
            const response = await fetch(getApiUrl(`/api/usuarios/${usuarioLogado.id}/senha`), {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ senhaAtual, novaSenha })
            });

            if (response.ok) {
                showSnackbar('Senha alterada com sucesso!', 'success');
                formContaSenha.reset();
                cacheSenhaAtual = '';
                cacheNovaSenha = '';
                cacheConfirmaSenha = '';
            } else {
                const errorText = await response.text();

                // Mapeamento de mensagens do servidor para mensagens amigáveis
                const mensagensErro = {
                    'Senha atual incorreta.': 'Senha atual incorreta. Verifique e tente novamente.',
                    'Senha atual e nova senha são obrigatórias.': 'Por favor, preencha todos os campos de senha.',
                    'Usuário não encontrado.': 'Conta não encontrada. Tente fazer login novamente.',
                    'Unauthorized': 'Sua sessão expirou. Faça login novamente.',
                };

                // Busca por correspondência parcial nas mensagens do servidor
                let mensagemFinal = null;
                for (const [chave, valor] of Object.entries(mensagensErro)) {
                    if (errorText && errorText.includes(chave)) {
                        mensagemFinal = valor;
                        break;
                    }
                }

                // Mapear por status HTTP se não encontrou mensagem específica
                if (!mensagemFinal) {
                    if (response.status === 401) {
                        mensagemFinal = 'Senha atual incorreta. Verifique e tente novamente.';
                    } else if (response.status === 404) {
                        mensagemFinal = 'Conta não encontrada. Tente fazer login novamente.';
                    } else if (response.status === 400) {
                        mensagemFinal = 'Requisição inválida. Verifique os campos e tente novamente.';
                    } else if (response.status >= 500) {
                        mensagemFinal = 'Erro interno no servidor. Tente novamente mais tarde.';
                    } else {
                        mensagemFinal = 'Não foi possível alterar a senha. Tente novamente.';
                    }
                }

                showSnackbar(mensagemFinal, 'error');
            }
        } catch (error) {
            logger.error('Erro na alteração de senha:', error);
            showSnackbar('Erro de conexão. Verifique sua internet e tente novamente.', 'error');
        } finally {
            if (btnAlterarSenha) btnAlterarSenha.disabled = false;
        }
    });
}

// --- TOGGLE SENHA ---
window.toggleSenha = function (inputId, btn) {
    const input = document.getElementById(inputId);
    const icon = btn.querySelector('i');
    if (input && icon) {
        if (input.type === 'password') {
            input.type = 'text';
            icon.classList.remove('fa-eye-slash');
            icon.classList.add('fa-eye');
        } else {
            input.type = 'password';
            icon.classList.remove('fa-eye');
            icon.classList.add('fa-eye-slash');
        }
    }
};

document.addEventListener('DOMContentLoaded', function () {

    // --- VERIFICA LOGIN E PERMISSÃO ---
    const usuarioLogadoString = localStorage.getItem('usuarioLogado');
    if (!usuarioLogadoString) {
        window.location.href = 'login.html'; // Redireciona se não estiver logado
        return;
    }

    const usuarioLogado = parseJsonSeguro(usuarioLogadoString);
    if (usuarioLogado) {
        const tipoUsuarioSeguro = getTipoUsuarioSeguro();
        const tipoUsuario = tipoUsuarioSeguro !== null ? tipoUsuarioSeguro : usuarioLogado.tipoUsuario;
        if (tipoUsuario !== 'GESTOR') {
            window.location.href = 'perfil-musico.html'; // Redireciona músico para o perfil dele
            return;
        }
    }

    // --- DADOS DO PERFIL (Integrado com API) ---
    const dadosPerfil = {
        nome: usuarioLogado.nome || "Gestor",
        username: "",
        whatsapp: "",
        email: usuarioLogado.email || "",
        corAvatar: "#fa9848",
        estado: "",
        cidade: "",
        nomeProdutora: "",
        tempoExperienciaGestao: "",
        generosMusicais: "",
        bio: "",
        linksProfissionais: ""
    };

    function inicializarPerfil() {
        const token = localStorage.getItem('authToken');
        fetch(getApiUrl(`/api/gestores/usuario/${usuarioLogado.id}`), {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(res => {
                if (res.status === 401) {
                    const erroAuth = new Error("Sessão expirada");
                    erroAuth.status = 401;
                    throw erroAuth;
                }
                if (!res.ok) throw new Error("Perfil não encontrado");
                return res.json();
            })
            .then(data => {
                dadosPerfil.nome = data.nome || dadosPerfil.nome;
                dadosPerfil.username = data.username || "";
                dadosPerfil.email = data.email || dadosPerfil.email;
                dadosPerfil.whatsapp = data.whatsapp || "";
                dadosPerfil.corAvatar = data.corAvatar || "#fa9848";
                dadosPerfil.estado = data.estado || "";
                dadosPerfil.cidade = data.cidade || "";
                dadosPerfil.nomeProdutora = data.nomeProdutora || "";
                dadosPerfil.tempoExperienciaGestao = data.tempoExperienciaGestao || "";
                dadosPerfil.generosMusicais = data.generosMusicais || "";
                dadosPerfil.bio = data.bio || "";
                dadosPerfil.linksProfissionais = data.linksProfissionais || "";

                carregarPerfil();
            })
            .catch(err => {
                if (err && err.status === 401) {
                    showSnackbar('Sua sessão expirou. Faça login novamente.', 'error');
                    localStorage.removeItem('usuarioLogado');
                    localStorage.removeItem('authToken');
                    setTimeout(() => {
                        window.location.href = 'login.html';
                    }, 1500);
                    return;
                }
                logger.warn(err);
                showSnackbar('Não foi possível carregar seus dados. Verifique sua conexão e tente novamente.', 'error');
                carregarPerfil();
            });
    }

    function salvarDados() {
        const dto = {
            nome: dadosPerfil.nome,
            username: dadosPerfil.username,
            corAvatar: dadosPerfil.corAvatar,
            whatsapp: dadosPerfil.whatsapp,
            estado: dadosPerfil.estado,
            cidade: dadosPerfil.cidade,
            nomeProdutora: dadosPerfil.nomeProdutora,
            tempoExperienciaGestao: dadosPerfil.tempoExperienciaGestao,
            generosMusicais: dadosPerfil.generosMusicais,
            bio: dadosPerfil.bio,
            linksProfissionais: dadosPerfil.linksProfissionais
        };

        const btnSalvar = formPerfil ? formPerfil.querySelector('button[type="submit"]') : null;
        if (btnSalvar) btnSalvar.disabled = true;

        const token = localStorage.getItem('authToken');
        fetch(getApiUrl(`/api/gestores/usuario/${usuarioLogado.id}/completo`), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(dto)
        })
            .then(async res => {
                if (!res.ok) {
                    const errData = await res.json().catch(() => ({}));
                    throw new Error(errData.message || "Falha ao salvar no servidor");
                }
                return res.json();
            })
            .then(() => {
                // ATUALIZAR INTERFACE (COR DO AVATAR NA NAVBAR)
                const navIcone = document.getElementById('perfilIcone');
                if (navIcone) {
                    navIcone.style.backgroundColor = dadosPerfil.corAvatar;
                }

                // ATUALIZAR LOCAL STORAGE PARA PERSISTIR A COR NAS OUTRAS PÁGINAS
                usuarioLogado.corAvatar = dadosPerfil.corAvatar;
                usuarioLogado.nome = dadosPerfil.nome;
                localStorage.setItem('usuarioLogado', JSON.stringify(usuarioLogado));

                // MARCAR QUE O PERFIL FOI CONFIGURADO (usado no index.html para redirecionar corretamente)
                localStorage.setItem('perfilConfigurado', 'true');

                showSnackbar("Perfil salvo com sucesso!");

                // REDIRECIONAR: se ainda não tem banda, vai configurar; se já tem, vai pro painel
                const destino = (usuarioLogado.bandaId === null || usuarioLogado.bandaId === undefined)
                    ? 'configurar-banda.html'
                    : 'banda.html';

                setTimeout(() => {
                    window.location.href = destino;
                }, 1000);
            })
            .catch(err => {
                logger.error(err);
                const inputUsername = document.getElementById('perfilUsername');
                if (err.message && err.message.includes("Username já está em uso")) {
                    if (inputUsername) inputUsername.closest('.input-with-prefix').classList.add('input-error');
                    showSnackbar("Este nome de usuário já está em uso. Escolha outro.", 'error');
                } else {
                    if (inputUsername) inputUsername.closest('.input-with-prefix').classList.remove('input-error');
                    showSnackbar(err.message || "Erro ao salvar perfil.", 'error');
                }
            })
            .finally(() => {
                if (btnSalvar) btnSalvar.disabled = false;
            });
    }

    // --- LÓGICA DAS ABAS ---
    const tabs = document.querySelectorAll('.tab-link');
    const contents = document.querySelectorAll('.tab-content');
    tabs.forEach(tab => {
        tab.addEventListener('click', function () {
            tabs.forEach(item => item.classList.remove('ativo'));
            contents.forEach(item => item.classList.remove('ativo'));
            const target = document.getElementById(this.dataset.tab);
            this.classList.add('ativo');
            if (target) target.classList.add('ativo');
        });
    });

    // --- FUNÇÕES DE RENDERIZAÇÃO ---

    // Gera iniciais do nome
    function getInitials(name) {
        if (!name) return "MM";
        const parts = name.trim().split(' ');
        if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }

    // Atualiza a visualização do Avatar
    function atualizarAvatarView() {
        const initials = getInitials(dadosPerfil.nome);
        document.getElementById('avatarInitials').textContent = initials;
        document.getElementById('avatarPreview').style.backgroundColor = dadosPerfil.corAvatar;

        // Atualiza a cor selecionada nos swatches
        document.querySelectorAll('.color-swatch').forEach(swatch => {
            if (swatch.dataset.color === dadosPerfil.corAvatar) {
                swatch.classList.add('selected');
            } else {
                swatch.classList.remove('selected');
            }
        });
    }

    // Carrega dados do perfil no formulário
    function carregarPerfil() {
        document.getElementById('perfilNome').value = dadosPerfil.nome;
        if (document.getElementById('perfilUsername')) document.getElementById('perfilUsername').value = dadosPerfil.username || "";
        if (document.getElementById("perfilWhatsapp")) document.getElementById("perfilWhatsapp").value = dadosPerfil.whatsapp || "";

        if (dadosPerfil.estado) {
            const selectEstado = document.getElementById('perfilEstado');
            const checkInterval = setInterval(() => {
                if (selectEstado && selectEstado.options.length > 1) {
                    selectEstado.value = dadosPerfil.estado;
                    carregarCidades(dadosPerfil.estado, dadosPerfil.cidade);
                    clearInterval(checkInterval);
                }
            }, 100);
        }

        if (document.getElementById('perfilNomeProdutora')) document.getElementById('perfilNomeProdutora').value = dadosPerfil.nomeProdutora || '';
        if (document.getElementById('perfilTempoExperienciaGestao')) document.getElementById('perfilTempoExperienciaGestao').value = dadosPerfil.tempoExperienciaGestao || '';

        const generosSalvos = dadosPerfil.generosMusicais || '';
        const genrePillsContainer = document.getElementById('genrePillsContainer');
        const inputGeneros = document.getElementById('perfilGeneros');
        if (genrePillsContainer) {
            const arr = generosSalvos.split(',').map(s => s.trim());
            const pills = genrePillsContainer.querySelectorAll('.genre-pill');
            pills.forEach(pill => {
                if (arr.includes(pill.getAttribute('data-value'))) {
                    pill.classList.add('selected');
                } else {
                    pill.classList.remove('selected');
                }
            });
            if (inputGeneros) inputGeneros.value = generosSalvos;
        }

        document.getElementById('perfilBio').value = dadosPerfil.bio || '';
        if (document.getElementById('perfilLinksProfissionais')) document.getElementById('perfilLinksProfissionais').value = dadosPerfil.linksProfissionais || '';

        // Conta e Segurança
        const emailInput = document.getElementById('contaEmail');
        if (emailInput) emailInput.value = dadosPerfil.email || '';

        atualizarAvatarView();
    }

    // --- EVENTOS DE FORMULÁRIO E CLIQUES ---

    // Avatar Color Picker
    const colorSwatches = document.querySelectorAll('.color-swatch');
    colorSwatches.forEach(swatch => {
        swatch.addEventListener('click', function () {
            dadosPerfil.corAvatar = this.dataset.color;
            atualizarAvatarView();
        });
    });

    // Atualizar Iniciais ao digitar o nome
    const inputNome = document.getElementById('perfilNome');
    if (inputNome) {
        inputNome.addEventListener('input', function () {
            dadosPerfil.nome = this.value;
            atualizarAvatarView();
        });
    }

    // Máscara para WhatsApp / Telefone
    const inputWhatsapp = document.getElementById('perfilWhatsapp');
    if (inputWhatsapp) {
        inputWhatsapp.addEventListener('input', function (e) {
            const x = e.target.value.replace(/\D/g, '').match(/(\d{0,2})(\d{0,5})(\d{0,4})/);
            e.target.value = !x[2] ? x[1] : '(' + x[1] + ') ' + x[2] + (x[3] ? '-' + x[3] : '');
        });
    }

    // Normaliza o Nome de Usuário (minúsculas, sem espaços/caracteres inválidos)
    const inputUsername = document.getElementById('perfilUsername');
    if (inputUsername) {
        inputUsername.addEventListener('input', function (e) {
            e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '');
            const wrapper = e.target.closest('.input-with-prefix');
            if (wrapper) wrapper.classList.remove('input-error');
        });
    }

    // Lógica de Pílulas (Gêneros Musicais)
    const genrePillsContainer = document.getElementById('genrePillsContainer');
    const inputGeneros = document.getElementById('perfilGeneros');

    if (genrePillsContainer) {
        genrePillsContainer.addEventListener('click', (e) => {
            if (e.target.classList.contains('genre-pill')) {
                e.target.classList.toggle('selected');

                const selectedPills = genrePillsContainer.querySelectorAll('.genre-pill.selected');
                const selectedValues = Array.from(selectedPills).map(pill => pill.getAttribute('data-value'));
                if (inputGeneros) inputGeneros.value = selectedValues.join(', ');
            }
        });
    }

    // Salvar o formulário de Perfil Geral
    const formPerfil = document.getElementById('formPerfilGestor');
    if (formPerfil) {
        formPerfil.addEventListener('submit', (e) => {
            e.preventDefault();
            dadosPerfil.nome = document.getElementById('perfilNome').value;
            if (document.getElementById('perfilUsername')) dadosPerfil.username = document.getElementById('perfilUsername').value.trim();
            if (document.getElementById("perfilWhatsapp")) dadosPerfil.whatsapp = document.getElementById("perfilWhatsapp").value;
            const uf = document.getElementById('perfilEstado').value;
            const cidade = document.getElementById('perfilCidade').value;
            dadosPerfil.estado = uf;
            dadosPerfil.cidade = cidade;

            if (document.getElementById('perfilNomeProdutora')) dadosPerfil.nomeProdutora = document.getElementById('perfilNomeProdutora').value;
            if (document.getElementById('perfilTempoExperienciaGestao')) dadosPerfil.tempoExperienciaGestao = document.getElementById('perfilTempoExperienciaGestao').value;

            dadosPerfil.generosMusicais = document.getElementById('perfilGeneros').value;

            dadosPerfil.bio = document.getElementById('perfilBio').value;
            if (document.getElementById('perfilLinksProfissionais')) dadosPerfil.linksProfissionais = document.getElementById('perfilLinksProfissionais').value;

            salvarDados();
        });
    }

    // --- LÓGICA DE EXCLUSÃO DE CONTA, ESTADOS/CIDADES E ALTERAR SENHA ---
    // Compartilhadas com perfil-musico.js -- ver scripts/perfil-comum.js.
    inicializarEstadosCidades('Não foi possível carregar a lista de estados. Tente recarregar a página.');

    // --- INICIALIZAÇÃO ---
    inicializarPerfil();

    inicializarExclusaoConta(usuarioLogado);
    inicializarAlterarSenha(usuarioLogado);

});

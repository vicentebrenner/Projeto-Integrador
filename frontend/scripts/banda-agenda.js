// Motor do calendário da página da banda (visão mês/semana/dia, mini-
// calendário, drag & drop, popover de evento). Extraído de banda.js --
// era um bloco de ~660 linhas claramente demarcado ali dentro
// ("MOTOR DO CALENDÁRIO"), sem nenhuma referência a outras seções do
// arquivo (financeiro, membros, repertório etc.). Carregado antes de
// banda.js em banda.html; como são scripts clássicos (sem módulos), o
// que é declarado aqui no nível superior fica disponível para banda.js
// do mesmo jeito que escapeHtml/getApiUrl (utils.js) já ficam.
//
// dadosAgenda também é lido e alterado por banda.js (ao salvar/remover um
// evento pelo modal e pela lista), por isso continua uma variável
// compartilhada em vez de virar estado só desta função.
let dadosAgenda = parseJsonSeguro(localStorage.getItem('dadosAgenda'), []);

    // ============================================================
    // MOTOR DO CALENDÁRIO (Google Calendar Style)
    // ============================================================
    const CAL = {
        today: new Date(),
        cursor: new Date(),       // data de navegação atual
        miniCursor: new Date(),   // cursor do mini-calendário
        visao: 'semana',          // 'mes' | 'semana' | 'dia'
        filtros: new Set(['show','ensaio','gravacao','outro']),
        draggingIdx: null,
    };

    const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
    const DIAS_SEMANA = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
    const HORAS = Array.from({length:24}, (_,i) => i); // 00h – 23h

    const COR_TIPO = { show:'#fa9848', ensaio:'#10b981', gravacao:'#8b5cf6', outro:'#3b82f6' };

    function isoToday() {
        const d = CAL.today;
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    }
    function isoDate(d) {
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    }
    function eventosDosDia(dataIso) {
        return dadosAgenda.filter(e => e.data === dataIso && CAL.filtros.has(e.tipo || 'outro'));
    }
    function iniciarCalendario() {
        // Toolbar nav
        document.getElementById('calBtnHoje')?.addEventListener('click', () => { CAL.cursor = new Date(CAL.today); renderCal(); });
        document.getElementById('calPrev')?.addEventListener('click', () => { navegar(-1); });
        document.getElementById('calNext')?.addEventListener('click', () => { navegar(1); });

        // View switcher
        document.querySelectorAll('.cal-view-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.cal-view-btn').forEach(b => b.classList.remove('ativo'));
                this.classList.add('ativo');
                CAL.visao = this.dataset.view;
                renderCal();
            });
        });

        // Mini-calendário nav
        document.getElementById('miniPrev')?.addEventListener('click', () => { CAL.miniCursor.setMonth(CAL.miniCursor.getMonth()-1); renderMini(); });
        document.getElementById('miniNext')?.addEventListener('click', () => { CAL.miniCursor.setMonth(CAL.miniCursor.getMonth()+1); renderMini(); });

        // Sidebar toggle (mobile)
        document.getElementById('calSidebarToggle')?.addEventListener('click', () => {
            document.getElementById('calSidebar')?.classList.toggle('aberto');
        });

        // Filtros de categoria
        document.querySelectorAll('.cat-filter').forEach(cb => {
            cb.addEventListener('change', function() {
                if (this.checked) CAL.filtros.add(this.dataset.tipo);
                else CAL.filtros.delete(this.dataset.tipo);
                renderCal();
            });
        });

        renderMini();
        renderCal();
        renderProximosEventos();
    }

    function navegar(dir) {
        if (CAL.visao === 'mes') {
            CAL.cursor.setMonth(CAL.cursor.getMonth() + dir);
        } else if (CAL.visao === 'semana') {
            CAL.cursor.setDate(CAL.cursor.getDate() + dir * 7);
        } else {
            CAL.cursor.setDate(CAL.cursor.getDate() + dir);
        }
        CAL.miniCursor = new Date(CAL.cursor);
        renderCal();
        renderMini();
    }

    function renderCal() {
        const label = document.getElementById('calCurrentDate');
        const content = document.getElementById('calContent');
        if (!content) return;
        content.innerHTML = '';
        content.className = 'cal-content cal-anim';
        void content.offsetWidth; // força reflow para animar

        if (CAL.visao === 'mes') {
            if (label) label.textContent = `${MESES[CAL.cursor.getMonth()]} ${CAL.cursor.getFullYear()}`;
            renderMes(content);
        } else if (CAL.visao === 'semana') {
            const semana = getSemana(CAL.cursor);
            const ini = semana[0], fim = semana[6];
            if (label) label.textContent = ini.getMonth() === fim.getMonth()
                ? `${ini.getDate()} – ${fim.getDate()} de ${MESES[ini.getMonth()]} ${ini.getFullYear()}`
                : `${ini.getDate()} ${MESES[ini.getMonth()].slice(0,3)} – ${fim.getDate()} ${MESES[fim.getMonth()].slice(0,3)} ${fim.getFullYear()}`;
            renderSemana(content, semana);
        } else {
            if (label) label.textContent = `${DIAS_SEMANA[CAL.cursor.getDay()]}, ${CAL.cursor.getDate()} de ${MESES[CAL.cursor.getMonth()]} ${CAL.cursor.getFullYear()}`;
            renderDia(content, CAL.cursor);
        }
    }

    // Renderizadores de mês/semana/dia e do mini-calendário movidos pra
    // scripts/banda-agenda-views.js.
    // ---- DRAG & DROP ----
    function onDragStart(e) {
        CAL.draggingIdx = parseInt(e.currentTarget.dataset.idx);
        e.dataTransfer.effectAllowed = 'move';
    }
    function onDrop(novaData, novaHora) {
        if (CAL.draggingIdx === null || CAL.draggingIdx < 0) return;
        dadosAgenda[CAL.draggingIdx].data = novaData;
        if (novaHora !== undefined) {
            dadosAgenda[CAL.draggingIdx].hora = `${String(novaHora).padStart(2,'0')}:00`;
        }
        localStorage.setItem('dadosAgenda', JSON.stringify(dadosAgenda));
        CAL.draggingIdx = null;
        renderCal();
        renderMini();
        showSnackbar('Evento movido!');
    }

    // ---- POPOVER DE EVENTO (Estilo Google Calendar) ----
    function mostrarPopoverEvento(ev, anchor) {
        document.querySelectorAll('.cal-popover').forEach(p => p.remove());

        const pop = document.createElement('div');
        pop.className = 'cal-popover';
        const cor = COR_TIPO[ev.tipo] || COR_TIPO.outro;
        const idx = dadosAgenda.indexOf(ev);
        const dataEvento = new Date(ev.data + 'T12:00:00');
        const hoje = new Date(); hoje.setHours(0,0,0,0);
        const diffDias = Math.round((dataEvento - hoje) / (1000 * 60 * 60 * 24));
        const diffTexto = diffDias === 0 ? 'Hoje' : diffDias === 1 ? 'Amanhã' : diffDias < 0 ? `Há ${Math.abs(diffDias)} dias` : `Em ${diffDias} dias`;
        const diffClass = diffDias < 0 ? 'pop-diff passado' : diffDias === 0 ? 'pop-diff hoje' : 'pop-diff futuro';

        const iconesTipo = { show: 'fa-microphone-alt', ensaio: 'fa-guitar', gravacao: 'fa-headphones', outro: 'fa-calendar-check' };
        const icone = iconesTipo[ev.tipo] || 'fa-calendar-check';
        const nomeTipo = { show: 'Show', ensaio: 'Ensaio', gravacao: 'Gravação', outro: 'Outro' };

        pop.innerHTML = `
            <div class="cal-pop-strip" style="background:${cor}"></div>
            <div class="cal-pop-actions-top">
                <button class="cal-pop-icon-btn cal-pop-edit" title="Editar título"><i class="fas fa-pencil-alt"></i></button>
                <button class="cal-pop-icon-btn cal-pop-close" title="Fechar"><i class="fas fa-times"></i></button>
            </div>
            <div class="cal-pop-body">
                <div class="cal-pop-title-row">
                    <span class="cal-pop-type-dot" style="background:${cor}"></span>
                    <h3 class="cal-pop-title" id="popTitulo_${idx}">${escapeHtml(ev.titulo)}</h3>
                </div>

                <div class="cal-pop-row">
                    <span class="cal-pop-icon-wrap"><i class="far fa-calendar-alt"></i></span>
                    <div>
                        <div class="cal-pop-date-main">${dataEvento.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
                        <span class="${diffClass}">${diffTexto}</span>
                    </div>
                </div>

                ${ev.hora ? `
                <div class="cal-pop-row">
                    <span class="cal-pop-icon-wrap"><i class="far fa-clock"></i></span>
                    <span>${escapeHtml(ev.hora)}</span>
                </div>` : ''}

                ${ev.local ? `
                <div class="cal-pop-row">
                    <span class="cal-pop-icon-wrap"><i class="fas fa-map-marker-alt"></i></span>
                    <span>${escapeHtml(ev.local)}</span>
                </div>` : ''}

                <div class="cal-pop-row">
                    <span class="cal-pop-icon-wrap"><i class="fas ${icone}"></i></span>
                    <span class="cal-pop-tipo-badge" style="background:${cor}20;color:${cor}">${nomeTipo[ev.tipo] || 'Outro'}</span>
                </div>
            </div>
            <div class="cal-pop-rsvp">
                <p class="cal-pop-rsvp-label">Sua presença</p>
                <div class="cal-pop-rsvp-buttons">
                    <button type="button" class="cal-pop-rsvp-btn confirmar ${ev.rsvp === 'confirmado' ? 'ativo' : ''}" data-rsvp="confirmado">
                        <i class="fas fa-check"></i> Confirmar
                    </button>
                    <button type="button" class="cal-pop-rsvp-btn recusar ${ev.rsvp === 'recusado' ? 'ativo' : ''}" data-rsvp="recusado">
                        <i class="fas fa-times"></i> Recusar
                    </button>
                </div>
            </div>
            <div class="cal-pop-footer">
                <button class="cal-pop-delete" data-idx="${idx}">
                    <i class="fas fa-trash-alt"></i> Remover evento
                </button>
            </div>`;

        // RSVP: confirmar/recusar presença (clicar de novo no mesmo botão remove a resposta)
        pop.querySelectorAll('.cal-pop-rsvp-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const valor = btn.dataset.rsvp;
                ev.rsvp = ev.rsvp === valor ? null : valor;
                localStorage.setItem('dadosAgenda', JSON.stringify(dadosAgenda));
                pop.querySelectorAll('.cal-pop-rsvp-btn').forEach(b => b.classList.remove('ativo'));
                if (ev.rsvp) btn.classList.add('ativo');
                showSnackbar(ev.rsvp === 'confirmado' ? 'Presença confirmada!' : ev.rsvp === 'recusado' ? 'Presença recusada.' : 'Resposta removida.');
            });
        });

        // Fechar
        pop.querySelector('.cal-pop-close').addEventListener('click', () => pop.remove());

        // Editar título inline
        pop.querySelector('.cal-pop-edit').addEventListener('click', () => {
            const h3 = pop.querySelector('.cal-pop-title');
            const input = document.createElement('input');
            input.className = 'cal-pop-title-input';
            input.value = h3.textContent;
            h3.replaceWith(input);
            input.focus();
            input.select();
            input.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    ev.titulo = input.value.trim() || ev.titulo;
                    renderCal(); renderMini(); renderProximosEventos();
                    pop.remove();
                }
                if (e.key === 'Escape') pop.remove();
            });
            input.addEventListener('blur', () => {
                ev.titulo = input.value.trim() || ev.titulo;
                localStorage.setItem('dadosAgenda', JSON.stringify(dadosAgenda));
                renderCal(); renderMini(); renderProximosEventos();
                pop.remove();
            });
        });

        // Remover
        pop.querySelector('.cal-pop-delete').addEventListener('click', () => {
            dadosAgenda.splice(idx, 1);
            localStorage.setItem('dadosAgenda', JSON.stringify(dadosAgenda));
            pop.remove();
            renderCal(); renderMini(); renderProximosEventos();
            showSnackbar('Evento removido.');
        });

        document.body.appendChild(pop);

        // Posicionamento inteligente
        const rect = anchor.getBoundingClientRect();
        const popW = 320, popH = 280;
        let top = rect.bottom + window.scrollY + 8;
        let left = rect.left + window.scrollX;

        // Evitar sair pela direita
        if (left + popW > window.innerWidth - 16) left = window.innerWidth - popW - 16;
        // Evitar sair pela parte inferior
        if (rect.bottom + popH > window.innerHeight) top = rect.top + window.scrollY - popH - 8;
        // Nunca sair pelo topo
        if (top < window.scrollY + 8) top = window.scrollY + 8;

        pop.style.top = `${top}px`;
        pop.style.left = `${Math.max(8, left)}px`;

        setTimeout(() => document.addEventListener('click', function handler(e) {
            if (!pop.contains(e.target) && e.target !== anchor) {
                pop.remove();
                document.removeEventListener('click', handler);
            }
        }), 50);
    }

    // ---- PRÓXIMOS ENCONTROS (Sidebar) ----
    function renderProximosEventos() {
        const container = document.getElementById('proximosEventosList');
        if (!container) return;

        const hoje = new Date(); hoje.setHours(0,0,0,0);
        const proximos = [...dadosAgenda]
            .filter(e => new Date(e.data + 'T12:00:00') >= hoje)
            .sort((a, b) => new Date(a.data) - new Date(b.data))
            .slice(0, 5); // Mostra até 5 próximos

        if (proximos.length === 0) {
            container.innerHTML = `<p class="cal-proximos-empty"><i class="far fa-calendar-check"></i><br>Nenhum evento<br>próximo.</p>`;
            return;
        }

        container.innerHTML = '';
        proximos.forEach(ev => {
            const dataEvento = new Date(ev.data + 'T12:00:00');
            const diffDias = Math.round((dataEvento - hoje) / (1000 * 60 * 60 * 24));
            const diffTexto = diffDias === 0 ? 'Hoje' : diffDias === 1 ? 'Amanhã' : `Em ${diffDias} dias`;
            const cor = COR_TIPO[ev.tipo] || COR_TIPO.outro;
            const diaStr = dataEvento.getDate();
            const mesStr = dataEvento.toLocaleString('pt-BR', { month: 'short' }).replace('.', '');

            const item = document.createElement('div');
            item.className = 'cal-proximo-item';
            item.innerHTML = `
                <div class="cal-prox-date" style="border-left-color:${cor}">
                    <span class="cal-prox-dia">${diaStr}</span>
                    <span class="cal-prox-mes">${mesStr}</span>
                </div>
                <div class="cal-prox-info">
                    <span class="cal-prox-titulo">${escapeHtml(ev.titulo)}</span>
                    <span class="cal-prox-diff">${escapeHtml(diffTexto)}${ev.hora ? ' · ' + escapeHtml(ev.hora) : ''}</span>
                </div>
                <div class="cal-prox-dot" style="background:${cor}"></div>
            `;
            item.addEventListener('click', () => mostrarPopoverEvento(ev, item));
            container.appendChild(item);
        });
    }


    // ---- ABRIR MODAL COM DATA PRÉ-PREENCHIDA ----
    function abrirModalNovaData(iso, hora) {
        const modal = document.getElementById('eventoModal');
        if (!modal) return;
        const dataInput = document.getElementById('dataEvento') || modal.querySelector('[name="dataEvento"]');
        const horaInput = modal.querySelector('[name="horaEvento"]') || modal.querySelector('#horaEvento');
        if (dataInput) dataInput.value = iso;
        if (horaInput && hora !== undefined) horaInput.value = `${String(hora).padStart(2,'0')}:00`;
        modal.style.display = 'block';
    }

    function carregarAgenda() { renderCal(); renderMini(); }

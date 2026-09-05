// Renderizadores das três visões do calendário da banda (mês, semana,
// dia) e do mini-calendário da sidebar. Extraído de scripts/banda-agenda.js
// -- esse arquivo, sozinho, ainda estourava o teto de linhas depois de
// sair de banda.js. Este bloco (os quatro "----" com cabeçalho próprio no
// arquivo original) é a metade "grade de células" do motor; a outra
// metade (navegação, popover de evento, drag & drop, sidebar de próximos
// encontros) fica em banda-agenda.js.
//
// Chama de volta pra banda-agenda.js (onDragStart, onDrop,
// mostrarPopoverEvento, abrirModalNovaData) e usa o estado dele (CAL,
// dadosAgenda, MESES, DIAS_SEMANA, HORAS, COR_TIPO, eventosDosDia,
// isoToday, isoDate) -- funciona porque os dois são scripts clássicos
// carregados na mesma página, não módulos: a ordem entre os dois não
// importa, contanto que ambos carreguem antes de banda.js chamar
// iniciarCalendario().

    // ---- VISÃO MÊS ----
    function renderMes(container) {
        const grid = document.createElement('div');
        grid.className = 'cal-month-grid';

        // Cabeçalho dias da semana
        DIAS_SEMANA.forEach(d => {
            const h = document.createElement('div');
            h.className = 'cal-month-dow';
            h.textContent = d;
            grid.appendChild(h);
        });

        const ano = CAL.cursor.getFullYear(), mes = CAL.cursor.getMonth();
        const primeiro = new Date(ano, mes, 1);
        const totalDias = new Date(ano, mes+1, 0).getDate();
        const offset = primeiro.getDay();
        const prevTotal = new Date(ano, mes, 0).getDate();

        // Dias do mês anterior
        for (let i = offset - 1; i >= 0; i--) {
            const cell = criarCelulaMes(new Date(ano, mes-1, prevTotal - i), true);
            grid.appendChild(cell);
        }
        // Dias do mês atual
        for (let d = 1; d <= totalDias; d++) {
            const cell = criarCelulaMes(new Date(ano, mes, d), false);
            grid.appendChild(cell);
        }
        // Completar última linha
        const total = offset + totalDias;
        const resto = total % 7 === 0 ? 0 : 7 - (total % 7);
        for (let d = 1; d <= resto; d++) {
            const cell = criarCelulaMes(new Date(ano, mes+1, d), true);
            grid.appendChild(cell);
        }

        container.appendChild(grid);
    }

    function criarCelulaMes(date, fora) {
        const cell = document.createElement('div');
        const iso = isoDate(date);
        cell.className = 'cal-month-cell' + (fora ? ' fora-mes' : '') + (iso === isoToday() ? ' hoje' : '');
        cell.dataset.date = iso;

        const numEl = document.createElement('span');
        numEl.className = 'cal-day-num';
        numEl.textContent = date.getDate();
        cell.appendChild(numEl);

        // Eventos do dia
        const evs = eventosDosDia(iso);
        const maxVisiveis = 3;
        evs.slice(0, maxVisiveis).forEach((ev, i) => {
            const chip = document.createElement('div');
            chip.className = 'cal-event-chip';
            chip.style.background = COR_TIPO[ev.tipo] || COR_TIPO.outro;
            chip.textContent = ev.titulo;
            chip.title = ev.titulo;
            chip.draggable = true;
            chip.dataset.idx = dadosAgenda.indexOf(ev);
            chip.addEventListener('dragstart', onDragStart);
            chip.addEventListener('click', e => { e.stopPropagation(); mostrarPopoverEvento(ev, chip); });
            cell.appendChild(chip);
        });
        if (evs.length > maxVisiveis) {
            const mais = document.createElement('div');
            mais.className = 'cal-mais-eventos';
            mais.textContent = `+${evs.length - maxVisiveis} mais`;
            cell.appendChild(mais);
        }

        // Drop target
        cell.addEventListener('dragover', e => { e.preventDefault(); cell.classList.add('cal-drop-over'); });
        cell.addEventListener('dragleave', () => cell.classList.remove('cal-drop-over'));
        cell.addEventListener('drop', e => { e.preventDefault(); cell.classList.remove('cal-drop-over'); onDrop(iso); });

        // Clique para criar evento
        cell.addEventListener('click', () => abrirModalNovaData(iso));

        return cell;
    }

    // ---- VISÃO SEMANA ----
    function getSemana(date) {
        const d = new Date(date);
        d.setDate(d.getDate() - d.getDay());
        return Array.from({length:7}, (_,i) => { const x = new Date(d); x.setDate(d.getDate()+i); return x; });
    }

    function renderSemana(container, semana) {
        const wrap = document.createElement('div');
        wrap.className = 'cal-week-wrap';

        // Cabeçalho dos dias
        const header = document.createElement('div');
        header.className = 'cal-week-header';
        const cornerEl = document.createElement('div');
        cornerEl.className = 'cal-week-corner';
        header.appendChild(cornerEl);
        semana.forEach(day => {
            const col = document.createElement('div');
            col.className = 'cal-week-head-col' + (isoDate(day) === isoToday() ? ' hoje' : '');
            col.innerHTML = `<span class="cal-dow-label">${DIAS_SEMANA[day.getDay()]}</span><span class="cal-day-badge${isoDate(day)===isoToday()?' hoje':''}">${day.getDate()}</span>`;
            col.addEventListener('click', () => abrirModalNovaData(isoDate(day)));
            header.appendChild(col);
        });
        wrap.appendChild(header);

        // Corpo Grid Engine
        const body = document.createElement('div');
        body.className = 'cal-week-body cal-grid-engine';

        // Linhas de Tempo e Divisórias Horizontais
        HORAS.forEach((hora, index) => {
            const timeLabel = document.createElement('div');
            timeLabel.className = 'cal-time-label-wrapper';
            timeLabel.style.gridRow = `${index + 1}`;
            timeLabel.style.gridColumn = '1';
            timeLabel.innerHTML = `<span class="cal-time-label">${String(hora).padStart(2,'0')}:00</span>`;
            body.appendChild(timeLabel);

            const gridLine = document.createElement('div');
            gridLine.className = 'cal-grid-line';
            gridLine.style.gridRow = `${index + 1}`;
            gridLine.style.gridColumn = '2 / -1';
            body.appendChild(gridLine);
        });

        // Colunas de Dias
        semana.forEach((day, index) => {
            const col = document.createElement('div');
            col.className = 'cal-day-col';
            col.style.gridRow = '1 / -1';
            col.style.gridColumn = `${index + 2}`;
            col.dataset.date = isoDate(day);

            // Linha da hora atual
            if (isoDate(day) === isoToday()) {
                const currentLine = document.createElement('div');
                currentLine.className = 'cal-current-time';
                const totalMinutes = CAL.today.getHours() * 60 + CAL.today.getMinutes();
                currentLine.style.top = `${(totalMinutes / (24 * 60)) * 100}%`;
                col.appendChild(currentLine);
            }

            // Eventos com horário nessa célula
            eventosDosDia(isoDate(day)).forEach(ev => {
                const evParts = (ev.hora || '00:00').split(':');
                const evHora = parseInt(evParts[0], 10);
                const evMin = parseInt(evParts[1] || '0', 10);

                const startMinutes = evHora * 60 + evMin;
                const duracaoHoras = ev.tipo === 'show' ? 3 : (ev.tipo === 'ensaio' ? 2 : 1.5);
                const duracaoMinutes = duracaoHoras * 60;

                const chip = document.createElement('div');
                chip.className = 'cal-week-event';
                chip.style.borderLeftColor = COR_TIPO[ev.tipo] || COR_TIPO.outro;
                chip.style.top = `${(startMinutes / (24 * 60)) * 100}%`;
                chip.style.height = `calc(${(duracaoMinutes / (24 * 60)) * 100}% - 2px)`;

                chip.innerHTML = `<strong>${escapeHtml(ev.titulo)}</strong><small>${escapeHtml(ev.hora || '')} · ${escapeHtml(ev.local || '')}</small>`;
                chip.draggable = true;
                chip.dataset.idx = dadosAgenda.indexOf(ev);
                chip.addEventListener('dragstart', onDragStart);
                chip.addEventListener('click', e => { e.stopPropagation(); mostrarPopoverEvento(ev, chip); });
                col.appendChild(chip);
            });

            col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('cal-drop-over'); });
            col.addEventListener('dragleave', () => col.classList.remove('cal-drop-over'));
            col.addEventListener('drop', e => {
                e.preventDefault(); col.classList.remove('cal-drop-over');
                const rect = col.getBoundingClientRect();
                const y = e.clientY - rect.top;
                const dropMinutes = (y / rect.height) * (24 * 60);
                const dropHour = Math.floor(dropMinutes / 60);
                onDrop(isoDate(day), dropHour);
            });
            col.addEventListener('click', (e) => {
                if (e.target === col) {
                    const rect = col.getBoundingClientRect();
                    const y = e.clientY - rect.top;
                    const clickMinutes = (y / rect.height) * (24 * 60);
                    const clickHour = Math.floor(clickMinutes / 60);
                    abrirModalNovaData(isoDate(day), clickHour);
                }
            });
            body.appendChild(col);
        });

        wrap.appendChild(body);
        container.appendChild(wrap);

        // Scroll até hora atual
        const scrollTarget = Math.max(0, CAL.today.getHours() - 2);
        setTimeout(() => { body.scrollTop = scrollTarget * 60; }, 50);
    }

    // ---- VISÃO DIA ----
    function renderDia(container, date) {
        const iso = isoDate(date);
        const wrap = document.createElement('div');
        wrap.className = 'cal-day-wrap';

        const header = document.createElement('div');
        header.className = 'cal-week-header';
        const cornerEl = document.createElement('div');
        cornerEl.className = 'cal-week-corner';
        header.appendChild(cornerEl);

        const colHead = document.createElement('div');
        colHead.className = 'cal-week-head-col' + (iso === isoToday() ? ' hoje' : '');
        colHead.style.flex = "1";
        colHead.innerHTML = `<span class="cal-dow-label">${DIAS_SEMANA[date.getDay()]}</span><span class="cal-day-badge${iso===isoToday()?' hoje':''}">${date.getDate()}</span>`;
        header.appendChild(colHead);
        wrap.appendChild(header);

        const body = document.createElement('div');
        body.className = 'cal-week-body cal-grid-engine cal-grid-day';

        HORAS.forEach((hora, index) => {
            const timeLabel = document.createElement('div');
            timeLabel.className = 'cal-time-label-wrapper';
            timeLabel.style.gridRow = `${index + 1}`;
            timeLabel.style.gridColumn = '1';
            timeLabel.innerHTML = `<span class="cal-time-label">${String(hora).padStart(2,'0')}:00</span>`;
            body.appendChild(timeLabel);

            const gridLine = document.createElement('div');
            gridLine.className = 'cal-grid-line';
            gridLine.style.gridRow = `${index + 1}`;
            gridLine.style.gridColumn = '2';
            body.appendChild(gridLine);
        });

        const col = document.createElement('div');
        col.className = 'cal-day-col';
        col.style.gridRow = '1 / -1';
        col.style.gridColumn = `2`;
        col.dataset.date = iso;

        if (iso === isoToday()) {
            const currentLine = document.createElement('div');
            currentLine.className = 'cal-current-time';
            const totalMinutes = CAL.today.getHours() * 60 + CAL.today.getMinutes();
            currentLine.style.top = `${(totalMinutes / (24 * 60)) * 100}%`;
            col.appendChild(currentLine);
        }

        eventosDosDia(iso).forEach(ev => {
            const evParts = (ev.hora || '00:00').split(':');
            const evHora = parseInt(evParts[0], 10);
            const evMin = parseInt(evParts[1] || '0', 10);

            const startMinutes = evHora * 60 + evMin;
            const duracaoHoras = ev.tipo === 'show' ? 3 : (ev.tipo === 'ensaio' ? 2 : 1.5);
            const duracaoMinutes = duracaoHoras * 60;

            const chip = document.createElement('div');
            chip.className = 'cal-day-event';
            chip.style.borderLeftColor = COR_TIPO[ev.tipo] || COR_TIPO.outro;
            chip.style.top = `${(startMinutes / (24 * 60)) * 100}%`;
            chip.style.height = `calc(${(duracaoMinutes / (24 * 60)) * 100}% - 2px)`;

            chip.innerHTML = `<strong>${escapeHtml(ev.titulo)}</strong><span>${escapeHtml(ev.hora||'')} · ${escapeHtml(ev.local||'')}</span>`;
            chip.addEventListener('click', e => { e.stopPropagation(); mostrarPopoverEvento(ev, chip); });
            col.appendChild(chip);
        });

        col.addEventListener('click', (e) => {
            if (e.target === col) {
                const rect = col.getBoundingClientRect();
                const y = e.clientY - rect.top;
                const clickMinutes = (y / rect.height) * (24 * 60);
                const clickHour = Math.floor(clickMinutes / 60);
                abrirModalNovaData(iso, clickHour);
            }
        });
        body.appendChild(col);

        wrap.appendChild(body);
        container.appendChild(wrap);

        const scrollTarget = Math.max(0, CAL.today.getHours() - 2);
        setTimeout(() => { body.scrollTop = scrollTarget * 60; }, 50);
    }

    // ---- MINI-CALENDÁRIO ----
    function renderMini() {
        const label = document.getElementById('miniLabel');
        const daysEl = document.getElementById('miniDays');
        if (!label || !daysEl) return;

        const ano = CAL.miniCursor.getFullYear(), mes = CAL.miniCursor.getMonth();
        label.textContent = `${MESES[mes].slice(0,3)} ${ano}`;
        daysEl.innerHTML = '';

        const primeiro = new Date(ano, mes, 1);
        const total = new Date(ano, mes+1, 0).getDate();
        const offset = primeiro.getDay();
        const prevTotal = new Date(ano, mes, 0).getDate();

        for (let i = offset-1; i >= 0; i--) {
            const s = document.createElement('span');
            s.className = 'mini-day fora'; s.textContent = prevTotal - i;
            daysEl.appendChild(s);
        }
        for (let d = 1; d <= total; d++) {
            const iso = `${ano}-${String(mes+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
            const s = document.createElement('span');
            s.className = 'mini-day' + (iso === isoToday() ? ' hoje' : '') + (iso === isoDate(CAL.cursor) ? ' selecionado' : '');
            if (eventosDosDia(iso).length) s.classList.add('tem-evento');
            s.textContent = d;
            s.addEventListener('click', () => {
                CAL.cursor = new Date(ano, mes, d);
                CAL.miniCursor = new Date(CAL.cursor);
                renderCal();
                renderMini();
            });
            daysEl.appendChild(s);
        }
        const resto = (offset + total) % 7 === 0 ? 0 : 7 - ((offset+total)%7);
        for (let d = 1; d <= resto; d++) {
            const s = document.createElement('span');
            s.className = 'mini-day fora'; s.textContent = d;
            daysEl.appendChild(s);
        }
    }


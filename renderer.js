// renderer.js
window.addEventListener('DOMContentLoaded', () => {
    // --- Seletores de Elementos DOM ---
    const loginScreen = document.getElementById('login-screen');
    const mainAppScreen = document.getElementById('main-app-screen');
    const loginButton = document.getElementById('login-button');

    const cellInput = document.getElementById('cell-input');
    const colorInput = document.getElementById('color-input');
    const collaboratorInput = document.getElementById('collaborator-input');
    const partCodeInput = document.getElementById('part-code-input');
    const automakerInput = document.getElementById('automaker-input');
    const projectInput = document.getElementById('project-input');
    const inspectionDateInput = document.getElementById('inspection-date-input');

    const addDefectButton = document.getElementById('add-defect-button');
    const submitButton = document.getElementById('submit-button');
    const defectsTableBody = document.querySelector('#defects-table tbody');

    const modal = document.getElementById('defect-modal');
    const cancelDefectButton = document.getElementById('cancel-defect-button');
    const registerDefectButton = document.getElementById('register-defect-button');

    const defectCodeInput = document.getElementById('defect-code-input');
    const defectNameInput = document.getElementById('defect-name-input');
    const localDefectCodeInput = document.getElementById('local-defect-code-input');
    const localDefectNameInput = document.getElementById('local-defect-name-input');
    
    let isUpdatingModal = false; // Flag para o modal
    let defeitosRegistrados = []; // Array para guardar os defeitos da inspeção atual
    
    // --- Lógica da Aplicação ---
    loginButton.addEventListener('click', () => {
        loginScreen.style.display = 'none';
        mainAppScreen.style.display = 'block';
    });
    
    inspectionDateInput.value = new Date().toISOString().split('T')[0];

    // Atualiza códigos da peça com base na célula (AGORA ASSÍNCRONO)
    cellInput.addEventListener('input', async () => {
        const cellText = cellInput.value;
        partCodeInput.innerHTML = '';
        automakerInput.value = '';
        projectInput.value = '';

        if (cellText) {
            const codes = await window.db.getPartCodes(cellText);
            if (codes && codes.length > 0) {
                partCodeInput.disabled = false;
                codes.forEach(code => {
                    const option = document.createElement('option');
                    option.value = code;
                    option.textContent = code;
                    partCodeInput.appendChild(option);
                });
                partCodeInput.dispatchEvent(new Event('change'));
            } else {
                partCodeInput.disabled = true;
            }
        } else {
            partCodeInput.disabled = true;
        }
    });

    // Atualiza detalhes da peça com base no código (AGORA ASSÍNCRONO)
    partCodeInput.addEventListener('change', async () => {
        const partCode = partCodeInput.value;
        const details = await window.db.getPartDetails(partCode);
        if (details) {
            automakerInput.value = details.montadora || '';
            projectInput.value = details.projeto || '';
        } else {
            automakerInput.value = '';
            projectInput.value = '';
        }
    });
    
    // --- Lógica do Modal ---
    addDefectButton.addEventListener('click', () => modal.style.display = 'flex');
    cancelDefectButton.addEventListener('click', () => modal.style.display = 'none');
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.style.display = 'none';
    });

    registerDefectButton.addEventListener('click', () => {
        const defeito = {
            codigoDefeito: defectCodeInput.value,
            nomeDefeito: defectNameInput.value,
            codigoLocal: localDefectCodeInput.value,
            nomeLocal: localDefectNameInput.value,
        };

        // Adiciona ao array e à tabela visual
        defeitosRegistrados.push(defeito);
        const newRow = defectsTableBody.insertRow();
        newRow.insertCell(0).textContent = defeito.codigoDefeito;
        newRow.insertCell(1).textContent = defeito.nomeDefeito;
        newRow.insertCell(2).textContent = defeito.codigoLocal;
        newRow.insertCell(3).textContent = defeito.nomeLocal;

        // Limpa e fecha o modal
        defectCodeInput.value = '';
        defectNameInput.value = '';
        localDefectCodeInput.value = '';
        localDefectNameInput.value = '';
        modal.style.display = 'none';
    });

    // --- Lógica de preenchimento automático no modal (AGORA ASSÍNCRONO) ---
    async function updateModalField(source, target, type, key) {
        if (isUpdatingModal) return;
        isUpdatingModal = true;
        const result = await window.db.getDefect({ type, key, value: source.value });
        if (result) {
            target.value = result.nome || result.codigo || result.nome_local || result.codigo_local || '';
        } else {
            target.value = '';
        }
        isUpdatingModal = false;
    }
    
    defectCodeInput.addEventListener('input', () => updateModalField(defectCodeInput, defectNameInput, 'global', 'code'));
    defectNameInput.addEventListener('input', () => updateModalField(defectNameInput, defectCodeInput, 'global', 'name'));
    localDefectCodeInput.addEventListener('input', () => updateModalField(localDefectCodeInput, localDefectNameInput, 'local', 'code'));
    localDefectNameInput.addEventListener('input', () => updateModalField(localDefectNameInput, localDefectCodeInput, 'local', 'name'));

    // --- Lógica de Submissão ---
    submitButton.addEventListener('click', async () => {
        const inspectionData = {
            celula: cellInput.value,
            cor: colorInput.value,
            colaborador: collaboratorInput.value,
            codigoPeca: partCodeInput.value,
            data: inspectionDateInput.value,
            defeitos: defeitosRegistrados
        };
        
        // Validação simples
        if (!inspectionData.codigoPeca || !inspectionData.colaborador) {
            alert('Por favor, preencha todos os campos obrigatórios.');
            return;
        }

        const result = await window.db.submitInspection(inspectionData);

        if (result.success) {
            alert('Inspeção registrada com sucesso!');
            // Limpa o formulário
            cellInput.value = '';
            colorInput.value = '';
            collaboratorInput.value = '';
            partCodeInput.innerHTML = '';
            automakerInput.value = '';
            projectInput.value = '';
            defectsTableBody.innerHTML = '';
            defeitosRegistrados = [];
        } else {
            alert(`Falha ao registrar a inspeção: ${result.error}`);
        }
    });
});
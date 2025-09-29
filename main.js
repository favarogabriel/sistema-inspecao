// main.js
const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

// Configuração da conexão com o banco de dados
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  Menu.setApplicationMenu(null);
  mainWindow.loadFile('index.html');
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    pool.end(); // Fecha a conexão com o banco ao sair
    app.quit();
  }
});

// --- Handlers de IPC para Comunicação com o Banco de Dados ---

// Busca códigos de peça com base no nome da célula
ipcMain.handle('db:get-part-codes', async (event, celulaNome) => {
  const query = `
    SELECT p.codigo FROM pecas p
    JOIN celulas c ON p.celula_id = c.id
    WHERE c.nome = $1
  `;
  try {
    const res = await pool.query(query, [celulaNome]);
    return res.rows.map(row => row.codigo);
  } catch (err) {
    console.error('Erro ao buscar códigos de peça:', err);
    return [];
  }
});

// Busca detalhes da peça com base no código
ipcMain.handle('db:get-part-details', async (event, pecaCodigo) => {
  const query = 'SELECT montadora, projeto FROM pecas WHERE codigo = $1';
  try {
    const res = await pool.query(query, [pecaCodigo]);
    return res.rows[0]; // Retorna o primeiro resultado ou undefined
  } catch (err) {
    console.error('Erro ao buscar detalhes da peça:', err);
    return null;
  }
});

// Busca defeitos (globais ou locais) por código ou nome
ipcMain.handle('db:get-defect', async (event, { type, key, value }) => {
  let query;
  if (type === 'global') {
    query = key === 'code'
      ? 'SELECT nome FROM defeitos_globais WHERE codigo = $1'
      : 'SELECT codigo FROM defeitos_globais WHERE nome = $1';
  } else {
    query = key === 'code'
      ? 'SELECT nome_local FROM defeitos_locais WHERE codigo_local = $1'
      : 'SELECT codigo_local FROM defeitos_locais WHERE nome_local = $1';
  }
  
  try {
    const res = await pool.query(query, [value]);
    return res.rows[0];
  } catch(err) {
    console.error('Erro ao buscar defeito:', err);
    return null;
  }
});


// Submete uma inspeção completa
ipcMain.handle('db:submit-inspection', async (event, data) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN'); 

        const pecaRes = await client.query('SELECT id FROM pecas WHERE codigo = $1', [data.codigoPeca]);
        if (pecaRes.rows.length === 0) throw new Error('Peça não encontrada');
        const pecaId = pecaRes.rows[0].id;

        const inspecaoQuery = `
            INSERT INTO inspecoes (peca_id, cor, colaborador, data_inspecao)
            VALUES ($1, $2, $3, $4) RETURNING id
        `;
        const inspecaoRes = await client.query(inspecaoQuery, [pecaId, data.cor, data.colaborador, data.data]);
        const inspecaoId = inspecaoRes.rows[0].id;

        for (const defeito of data.defeitos) {
            const defeitoGlobalRes = await client.query('SELECT id FROM defeitos_globais WHERE codigo = $1', [defeito.codigoDefeito]);
            const defeitoLocalRes = await client.query('SELECT id FROM defeitos_locais WHERE codigo_local = $1', [defeito.codigoLocal]);
            
            const defeitoGlobalId = defeitoGlobalRes.rows.length > 0 ? defeitoGlobalRes.rows[0].id : null;
            const defeitoLocalId = defeitoLocalRes.rows.length > 0 ? defeitoLocalRes.rows[0].id : null;

            if(defeitoGlobalId || defeitoLocalId) {
                 await client.query(
                    'INSERT INTO inspecao_defeitos (inspecao_id, defeito_global_id, defeito_local_id) VALUES ($1, $2, $3)',
                    [inspecaoId, defeitoGlobalId, defeitoLocalId]
                );
            }
        }

        await client.query('COMMIT');
        return { success: true };
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Erro ao submeter inspeção:', err);
        return { success: false, error: err.message };
    } finally {
        client.release(); 
    }
});
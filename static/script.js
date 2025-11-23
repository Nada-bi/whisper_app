document.addEventListener('DOMContentLoaded', function() {
    const uploadForm = document.getElementById('uploadForm');
    const audioFileInput = document.getElementById('audioFile');
    const fileNameSpan = document.querySelector('.file-name');
    const submitBtn = document.getElementById('submitBtn');
    const btnText = document.querySelector('.btn-text');
    const btnLoading = document.querySelector('.btn-loading');
    const resultSection = document.getElementById('resultSection');
    const fileNameElement = document.getElementById('fileName');
    const transcriptionText = document.getElementById('transcriptionText');
    const copyBtn = document.getElementById('copyBtn');
    const refreshBtn = document.getElementById('refreshBtn');
    const transcriptsList = document.getElementById('transcriptsList');
    const healthStatus = document.getElementById('healthStatus');

    // Mettre à jour le nom du fichier sélectionné
    audioFileInput.addEventListener('change', function() {
        if (this.files.length > 0) {
            fileNameSpan.textContent = this.files[0].name;
        } else {
            fileNameSpan.textContent = 'Aucun fichier sélectionné';
        }
    });

    // Soumission du formulaire
    uploadForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        if (!audioFileInput.files.length) {
            alert('Veuillez sélectionner un fichier audio');
            return;
        }

        const formData = new FormData();
        formData.append('file', audioFileInput.files[0]);

        // Afficher l'état de chargement
        btnText.style.display = 'none';
        btnLoading.style.display = 'inline-block';
        submitBtn.disabled = true;

        try {
            const response = await fetch('/transcribe/', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.status === 'success') {
                // Afficher le résultat
                fileNameElement.textContent = result.filename;
                transcriptionText.textContent = result.transcription;
                resultSection.style.display = 'block';
                
                // Faire défiler jusqu'au résultat
                resultSection.scrollIntoView({ behavior: 'smooth' });
                
                // Recharger la liste des transcriptions
                loadTranscripts();
            } else {
                alert('Erreur: ' + result.message);
            }
        } catch (error) {
            console.error('Erreur:', error);
            alert('Une erreur est survenue lors de la transcription');
        } finally {
            // Réinitialiser le bouton
            btnText.style.display = 'inline-block';
            btnLoading.style.display = 'none';
            submitBtn.disabled = false;
        }
    });

    // Copier le texte
    copyBtn.addEventListener('click', function() {
        const text = transcriptionText.textContent;
        navigator.clipboard.writeText(text).then(() => {
            const originalText = copyBtn.textContent;
            copyBtn.textContent = '✓ Copié !';
            setTimeout(() => {
                copyBtn.textContent = originalText;
            }, 2000);
        });
    });

    // Actualiser la liste des transcriptions
    refreshBtn.addEventListener('click', loadTranscripts);

    // Charger les transcriptions existantes
    async function loadTranscripts() {
        try {
            const response = await fetch('/transcripts/');
            const result = await response.json();

            if (result.status === 'success') {
                displayTranscripts(result.transcripts);
            }
        } catch (error) {
            console.error('Erreur lors du chargement des transcriptions:', error);
        }
    }

    // Afficher les transcriptions
    function displayTranscripts(transcripts) {
        if (transcripts.length === 0) {
            transcriptsList.innerHTML = '<p>Aucune transcription disponible</p>';
            return;
        }

        transcriptsList.innerHTML = transcripts.map(transcript => `
            <div class="transcript-item" onclick="showTranscript('${transcript.filename}', \`${transcript.content.replace(/`/g, '\\`')}\`)">
                <div class="transcript-header">
                    <span class="transcript-filename">${transcript.filename}</span>
                    <span class="transcript-size">${transcript.size} caractères</span>
                </div>
                <div class="transcript-preview">${transcript.content.substring(0, 100)}${transcript.content.length > 100 ? '...' : ''}</div>
            </div>
        `).join('');
    }

    // Afficher une transcription complète
    window.showTranscript = function(filename, content) {
        fileNameElement.textContent = filename;
        transcriptionText.textContent = content;
        resultSection.style.display = 'block';
        resultSection.scrollIntoView({ behavior: 'smooth' });
    };

    // Vérifier l'état du service
    async function checkHealth() {
        try {
            const response = await fetch('/health/');
            const status = await response.json();

            healthStatus.innerHTML = `
                <div class="health-status">
                    <div class="status-item ${status.ffmpeg_available ? '' : 'warning'}">
                        <strong>FFmpeg:</strong> ${status.ffmpeg_available ? '✅ Disponible' : '⚠️ Non disponible'}
                    </div>
                    <div class="status-item ${status.model_loaded ? '' : 'error'}">
                        <strong>Modèle Whisper:</strong> ${status.model_loaded ? '✅ Chargé' : '❌ Non chargé'}
                    </div>
                    <div class="status-item">
                        <strong>Modèle:</strong> ${status.model_name}
                    </div>
                </div>
            `;
        } catch (error) {
            healthStatus.innerHTML = '<div class="status-item error">❌ Service indisponible</div>';
        }
    }

    // Initialisation
    loadTranscripts();
    checkHealth();
    setInterval(checkHealth, 30000); // Vérifier toutes les 30 secondes
});
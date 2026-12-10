/* === CONFIGURACIÓN DE FIREBASE === */

const firebaseConfig = {
    apiKey: "AIzaSyALqKuQR6UCfleFPv6lFCu__okW8WgDFrk",
    authDomain: "procesos-andares.firebaseapp.com",
    projectId: "procesos-andares",
    storageBucket: "procesos-andares.firebasestorage.app",
    messagingSenderId: "302005670169",
    appId: "1:302005670169:web:2ce78ae04faaac49ecb588"
};

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

/* === LÓGICA DE INICIO DE SESIÓN === */
document.addEventListener("DOMContentLoaded", () => {
    // BLOQUEAR LETRAS EN FORMULARIOS DE LOGIN
    const inputsLogin = ['empNumero', 'empNip', 'newNip1', 'newNip2'];
    inputsLogin.forEach(id => {
        const input = document.getElementById(id);
        if(input) {
            input.setAttribute('inputmode', 'numeric'); // Fuerza el teclado numérico en móviles
            input.addEventListener('input', function() {
                this.value = this.value.replace(/[^0-9]/g, ''); // Elimina automáticamente letras y símbolos
            });
        }
    });
    const loginForm = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');
    const step1 = document.getElementById('login-step-1');
    const step2 = document.getElementById('login-step-2');
    const btnIngresar2 = document.getElementById('btn-ingresar-2');
    
    let activeLoginId = null;
    let activeLoginEmp = null;

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            loginError.style.display = 'none';

            // Validar Paso 1
            if (step1.style.display !== 'none') {
                const numEmpleado = document.getElementById('empNumero').value.trim();
                const nip = document.getElementById('empNip').value.trim();
                const correoFicticio = `${numEmpleado}@andares.com`;

                try {
                    const docRef = db.collection('Plantilla').doc(numEmpleado);
                    const docSnap = await docRef.get();

                    if (docSnap.exists) {
                        const datosEmpleado = docSnap.data();

                        // Autorizar acceso a Admin, Encargado y Op
                        if (datosEmpleado.puesto === 'Admin' || datosEmpleado.puesto === 'Encargado' || datosEmpleado.puesto === 'Op') {
                            
                            // Si es su primera vez, lo mandamos al paso 2
                            if (datosEmpleado.primer_ingreso) {
                                activeLoginId = numEmpleado;
                                activeLoginEmp = datosEmpleado;
                                step1.style.display = 'none';
                                step2.style.display = 'block';
                                // Hacemos que el NIP normal deje de ser "required" para que no bloquee el formulario
                                document.getElementById('empNip').removeAttribute('required');
                                return;
                            }

                  // Si NO es primera vez, validar NIP con Firebase Auth
                  const correoFicticio = `${numEmpleado}@andares.com`;
                  try {
                      await firebase.auth().signInWithEmailAndPassword(correoFicticio, nip);
                      
                      sessionStorage.setItem('sesionActiva', JSON.stringify({
                          numero: numEmpleado,
                          nombre: datosEmpleado.nombre,
                          puesto: datosEmpleado.puesto
                      }));
                      window.location.href = 'dashboard.html';
                  } catch (error) {
                      loginError.innerText = "NIP incorrecto.";
                      loginError.style.display = 'block';
                  }
                        } else {
                            loginError.innerText = "Acceso denegado. Se requieren permisos especiales.";
                            loginError.style.display = 'block';
                        }
                    } else {
                        loginError.innerText = "El número de empleado no está registrado.";
                        loginError.style.display = 'block';
                    }
                } catch (error) {
                    console.error("Error al iniciar sesión:", error);
                    loginError.innerText = "Error de conexión con la base de datos.";
                    loginError.style.display = 'block';
                }
            }
        });
        
        // Validar Paso 2 (Crear y guardar nuevo NIP)
        if (btnIngresar2) {
            btnIngresar2.addEventListener('click', async () => {
                const nip1 = document.getElementById('newNip1').value.trim();
                const nip2 = document.getElementById('newNip2').value.trim();
                loginError.style.display = 'none';

                if (nip1.length !== 6) {
                    loginError.innerText = "El NIP debe tener 6 dígitos.";
                    loginError.style.display = 'block';
                    return;
                }

                if (nip1 !== nip2) {
                    loginError.innerText = "Las contraseñas no coinciden. Intenta de nuevo.";
                    loginError.style.display = 'block';
                    return;
                }

                try {
                    // Creamos el correo ficticio para Firebase Auth
                    const correoFicticio = `${activeLoginId}@andares.com`;
                    
                    // 1. Registramos al usuario de forma segura en Firebase
                    await auth.createUserWithEmailAndPassword(correoFicticio, nip1);

                    // 2. Actualizamos Firestore (ya no guardamos el nip como texto plano)
                    await db.collection('Plantilla').doc(activeLoginId).update({
                        nip: "", 
                        primer_ingreso: false
                    });

                    // 3. Guardamos sesión local para la UI y redirigimos
                    sessionStorage.setItem('sesionActiva', JSON.stringify({
                        numero: activeLoginId,
                        nombre: activeLoginEmp.nombre,
                        puesto: activeLoginEmp.puesto
                    }));
                    window.location.href = 'dashboard.html';
                } catch (error) {
                    console.error("Error al guardar contraseña en Auth:", error);
                    loginError.innerText = "Error al registrar el NIP en el sistema.";
                    loginError.style.display = 'block';
                }
            });
        }
    }
});
// Escuchador para el cambio de estación (Verano / Invierno) con Animación
const seasonToggle = document.getElementById('season-toggle');
if (seasonToggle) {
    seasonToggle.addEventListener('change', () => {
        // 1. Forzar el recálculo de las tablas del camión
        document.querySelectorAll('.calc-input').forEach(input => {
            if(input.value) { 
                input.dispatchEvent(new Event('input'));
            }
        });
        
        // 2. Disparar la animación de partículas
        lanzarEfectoEstacion();
    });
}

// Función encargada de crear la lluvia de hojas o nieve
function lanzarEfectoEstacion() {
    const esInvierno = document.getElementById('season-toggle').checked;
    
    // Limpiar partículas viejas si el usuario clickea muy rápido
    document.querySelectorAll('.estacion-particula').forEach(p => p.remove());
    
    // Definimos los símbolos a usar según la temporada
    const simbolos = esInvierno ? ['❄', '❅', '❆', '•'] : ['🍂', '🍁', '🍃'];
    const cantidad = 30; // Número de elementos que caerán

    for (let i = 0; i < cantidad; i++) {
        const particula = document.createElement('div');
        particula.className = 'estacion-particula';
        
        // Selecciona un símbolo al azar de la lista
        particula.innerText = simbolos[Math.floor(Math.random() * simbolos.length)];
        
        // Generamos variaciones aleatorias para que se vea natural y orgánico
        const posicionIzquierda = Math.random() * 100; // En qué parte horizontal de la pantalla inicia
        const duracion = Math.random() * 3 + 2.5;     // Tiempo en caer (entre 2.5 y 5.5 segundos)
        const retraso = Math.random() * 1.5;          // Retraso para que no caigan todas al mismo tiempo
        const tamano = esInvierno ? (Math.random() * 14 + 10) : (Math.random() * 18 + 14); // Tamaño en px
        
        // Aplicamos los estilos aleatorios directamente
        particula.style.left = `${posicionIzquierda}%`;
        particula.style.animationDuration = `${duracion}s`;
        particula.style.animationDelay = `${retraso}s`;
        particula.style.fontSize = `${tamano}px`;
        
        // Si es invierno, le damos un sutil brillo blanco para que resalte en el fondo oscuro
        if (esInvierno) {
            particula.style.color = '#ffffff';
            particula.style.textShadow = '0 0 5px rgba(255,255,255,0.6)';
        }

        document.body.appendChild(particula);

        // Al terminar su animación, el navegador la elimina automáticamente para no consumir memoria
        particula.addEventListener('animationend', () => {
            particula.remove();
        });
    }
}

/* === LÓGICA DE FECHA DINÁMICA DE COMPARACIÓN (INLINE) === */
const cmDiasInput = document.getElementById('cm-dias-input');
const cmFechaHoy = document.getElementById('cm-fecha-hoy');
const cmFechaPasada = document.getElementById('cm-fecha-pasada');

function actualizarFechasInline() {
    const dias = parseInt(cmDiasInput.value) || 0;
    const hoy = new Date();
    
    // 1. Calcular y formatear la fecha de hoy
    const ddHoy = String(hoy.getDate()).padStart(2, '0');
    const mmHoy = String(hoy.getMonth() + 1).padStart(2, '0');
    const yyyyHoy = hoy.getFullYear();
    const fechaHoyFormateada = `${ddHoy}/${mmHoy}/${yyyyHoy}`;
    cmFechaHoy.textContent = fechaHoyFormateada;
    
    // 2. Calcular y formatear la fecha pasada
    const fechaPasada = new Date();
    fechaPasada.setDate(hoy.getDate() - dias);
    const ddPasada = String(fechaPasada.getDate()).padStart(2, '0');
    const mmPasada = String(fechaPasada.getMonth() + 1).padStart(2, '0');
    const yyyyPasada = fechaPasada.getFullYear();
    const fechaPasadaFormateada = `${ddPasada}/${mmPasada}/${yyyyPasada}`;
    cmFechaPasada.textContent = fechaPasadaFormateada;

    // 3. ACTUALIZAR LOS ENCABEZADOS DE TODAS LAS TABLAS
    document.querySelectorAll('.th-fecha-pasada').forEach(th => {
        th.textContent = fechaPasadaFormateada;
    });
    document.querySelectorAll('.th-fecha-hoy').forEach(th => {
        th.textContent = fechaHoyFormateada;
    });
}

if(cmDiasInput) {
    cmDiasInput.addEventListener('input', actualizarFechasInline);
    actualizarFechasInline();
}

/* === LÓGICA GENERADOR QR === */
const btnGenerarQR = document.getElementById('btn-generar-qr');
const qrcodeDisplay = document.getElementById('qrcode-display');
const qrResultadoTexto = document.getElementById('qr-resultado-texto');
const qrResultArea = document.getElementById('qr-result-area');

if(btnGenerarQR) {
    btnGenerarQR.addEventListener('click', () => {
        const apartadoSufijo = document.getElementById('qr-apartado').value;
        const posicionInput = document.getElementById('qr-posicion').value;

        // Validación simple
        if (!posicionInput || posicionInput <= 0) {
            alert("Por favor, ingresa un número de posición válido.");
            return;
        }

        // Formatear a 3 dígitos y armar la clave
        // Formatear para que la posición siempre ocupe 5 espacios, rellenando con ceros a la izquierda
        const posicionPadded = posicionInput.toString().padStart(5, '0');
        const claveFinal = `${posicionPadded}${apartadoSufijo}`;

        // Limpiar y mostrar el área de resultado
        qrcodeDisplay.innerHTML = "";
        qrResultArea.style.display = "flex"; 

        // Determinar el color del código QR
        // "01" (Señora) = Rojo fuerte | "02" (Caballero) = Azul profundo
        const colorQr = apartadoSufijo === "01" ? "#cc0000" : "#0055cc";

        // Generar QR con el color seleccionado
        new QRCode(qrcodeDisplay, {
            text: claveFinal,
            width: 200,
            height: 200,
            colorDark : colorQr,
            colorLight : "#ffffff",
            correctLevel : QRCode.CorrectLevel.H
        });

        // Mostrar el texto (también le aplicamos el color para que combine)
        qrResultadoTexto.innerText = claveFinal;
        qrResultadoTexto.style.color = colorQr;
    });
}

/* === PANTALLA DE CARGA === */
setTimeout(() => {
    const splash = document.getElementById("splash-screen");
    if (splash) {
        splash.classList.add("fade-out");
    }
}, 2000); // 2000 milisegundos = 2 segundos

document.addEventListener("DOMContentLoaded", () => {

/* === ANIMACIÓN SCROLL HERO === */
const heroText = document.getElementById('hero-text');
const topbar = document.getElementById('top');

window.addEventListener('scroll', () => {
    // Cuando baje más de 50px se activa la animación
    if (window.scrollY > 50) {
        if(heroText) heroText.classList.add('scrolled');
        if(topbar) topbar.classList.add('scrolled');
    } else {
        if(heroText) heroText.classList.remove('scrolled');
        if(topbar) topbar.classList.remove('scrolled');
    }
});

/* === MENÚ Y NAVEGACIÓN === */
const menuBtn = document.getElementById("menu-btn");
const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("menu-overlay");
function openMenu() { sidebar.classList.add("open"); overlay.classList.add("show"); }
function closeMenu() { sidebar.classList.remove("open"); overlay.classList.remove("show"); }
menuBtn.addEventListener("click", (e) => { e.stopPropagation(); if (sidebar.classList.contains("open")) closeMenu(); else openMenu(); });
overlay.addEventListener("click", () => closeMenu());
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
sidebar.querySelectorAll("a[data-scroll-to]").forEach(link => {
    link.addEventListener("click", (ev) => {
    ev.preventDefault(); const target = link.getAttribute("href"); closeMenu();
    setTimeout(() => {
        const el = document.querySelector(target);
        if(el) { const top = Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - 20); window.scrollTo({ top, behavior: "smooth" }); }
    }, 180);
    });
});

/* === TARJETAS SIMPLES: sin flip ni pestañas ===
   Las tarjetas de Señora / Caballero ahora muestran Total,
   España y México a la vez, todo a la vista. La lógica de
   cálculo no cambia. */

// Fórmulas matemáticas
function redondear(valor){ return Math.round(Number(valor)); }

function calcularSenora(unidades){
    const switchEstacion = document.getElementById('season-toggle');
    const divisorEstacion = (switchEstacion && switchEstacion.checked) ? 25 : 35;
    
    const u = Number(unidades) || 0; 
    return {
        buffer: redondear((u * 0.7) / divisorEstacion / 5), 
        piso: redondear((u * 0.3) / divisorEstacion / 4)
    };
}

function calcularCaballero(unidades){
    const switchEstacion = document.getElementById('season-toggle');
    const divisorEstacion = (switchEstacion && switchEstacion.checked) ? 20 : 30;
    
    const u = Number(unidades) || 0; 
    return {
        buffer: redondear((u * 0.7) / divisorEstacion / 5), 
        piso: redondear((u * 0.3) / divisorEstacion / 4)
    };
}

/* 2. Números de Buffer y Piso animados: suben contando en vez de saltar.
   Guarda la animación en curso de cada elemento para cancelarla si el
   usuario sigue escribiendo. Respeta prefers-reduced-motion. */
const animacionesNumeros = new Map();
function animarNumero(el, valorFinal) {
    if (!el) return;
    const destino = isFinite(valorFinal) ? valorFinal : 0;
    const animacionPrevia = animacionesNumeros.get(el);
    if (animacionPrevia) cancelAnimationFrame(animacionPrevia);
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.textContent = destino;
        return;
    }
    const inicio = Number(el.textContent) || 0;
    if (inicio === destino) {
        el.textContent = destino;
        return;
    }
    const duracion = 800;
    el.classList.add('numero-cambia');
    let tiempoInicio = null;
    function paso(tiempo) {
        if (tiempoInicio === null) tiempoInicio = tiempo;
        const progreso = Math.min((tiempo - tiempoInicio) / duracion, 1);
        const suavizado = 1 - Math.pow(1 - progreso, 3);
        el.textContent = Math.round(inicio + (destino - inicio) * suavizado);
        if (progreso < 1) {
            animacionesNumeros.set(el, requestAnimationFrame(paso));
        } else {
            el.textContent = destino;
            el.classList.remove('numero-cambia');
            animacionesNumeros.delete(el);
        }
    }
    animacionesNumeros.set(el, requestAnimationFrame(paso));
}

// Actualiza los números visuales en pantalla
function actualizarCantidades(tab, side, unidades) {
    let calcs = side === 'senora' ? calcularSenora(unidades) : calcularCaballero(unidades);
    animarNumero(document.getElementById(`${side}-buffer-${tab}`), calcs.buffer);
    animarNumero(document.getElementById(`${side}-piso-${tab}`), calcs.piso);
}

// Suma España y México y lo manda a Total
function syncTotales(side) {
    const valEspana = Number(document.getElementById(`${side}-input-espana`).value) || 0;
    const valMexico = Number(document.getElementById(`${side}-input-mexico`).value) || 0;
    const suma = valEspana + valMexico;

    const inputTotal = document.getElementById(`${side}-input-total`);
    inputTotal.value = suma > 0 ? suma : ""; 
    actualizarCantidades('total', side, suma);
}

// Escucha cada vez que se escribe en un input
document.querySelectorAll('.calc-input').forEach(input => {
    input.addEventListener('input', (e) => {
        /* El TOTAL es solo lectura (suma de España + México):
           no se captura ahí, así que se ignoran sus eventos. */
        if (e.target.readOnly) return;
        e.target.value = e.target.value.replace(/[^0-9.]/g,''); // Evita letras
        const val = Number(e.target.value) || 0;
        const tab = e.target.dataset.tab;
        const side = e.target.dataset.side;

        // Actualiza la pestaña en la que estás escribiendo
        actualizarCantidades(tab, side, val);

        // Si estás en España o México, actualiza el Total en segundo plano
        if (tab === 'espana' || tab === 'mexico') {
            syncTotales(side);
        }
    });
});

/* =========================================
    LÓGICA GENERAR PDF (AMBAS SECCIONES)
    ========================================= */
    
// 1. PDF MATERIAL DE CAMIÓN
const btnGuardarPdf = document.getElementById("btn-guardar-pdf");
if(btnGuardarPdf) {
    btnGuardarPdf.addEventListener("click", () => {
        // Llamamos a la librería directamente para evitar conflictos
        const doc = new window.jspdf.jsPDF();

        doc.setFillColor(17, 17, 17);
        doc.rect(0, 0, 210, 45, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.text("MATERIAL DE CAMIÓN", 105, 22, { align: "center" });
        
        doc.setFontSize(12);
        doc.setFont("helvetica", "normal");
        const dateStr = document.getElementById("cm-fecha-hoy") ? document.getElementById("cm-fecha-hoy").textContent : new Date().toLocaleDateString('es-MX');
        doc.text(`PULL&BEAR ANDARES 5344   |   Fecha: ${dateStr}`, 105, 32, { align: "center" });

        doc.setTextColor(0, 0, 0); 
        let y = 60; 

        const tabsToExport = [
            { id: 'total', title: 'TOTAL GENERAL' },
            { id: 'espana', title: 'ESPAÑA' },
            { id: 'mexico', title: 'MÉXICO' }
        ];

        tabsToExport.forEach(tab => {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(14);
            doc.setDrawColor(200, 200, 200);
            doc.setFillColor(245, 245, 245);
            doc.rect(15, y - 7, 180, 12, 'F');
            doc.text(tab.title, 20, y);
            y += 15;

            const sInp = document.getElementById(`senora-input-${tab.id}`).value || "0";
            const sBuf = document.getElementById(`senora-buffer-${tab.id}`).textContent || "0";
            const sPis = document.getElementById(`senora-piso-${tab.id}`).textContent || "0";
            
            const cInp = document.getElementById(`caballero-input-${tab.id}`).value || "0";
            const cBuf = document.getElementById(`caballero-buffer-${tab.id}`).textContent || "0";
            const cPis = document.getElementById(`caballero-piso-${tab.id}`).textContent || "0";

            doc.setFontSize(12);
            doc.setFont("helvetica", "bold");
            doc.text("SEÑORA", 35, y);
            doc.setFont("helvetica", "normal");
            doc.text(`Unidades: ${sInp}`, 35, y + 8);
            doc.text(`Buffer: ${sBuf}`, 35, y + 16);
            doc.text(`Piso: ${sPis}`, 35, y + 24);

            doc.setFont("helvetica", "bold");
            doc.text("CABALLERO", 125, y);
            doc.setFont("helvetica", "normal");
            doc.text(`Unidades: ${cInp}`, 125, y + 8);
            doc.text(`Buffer: ${cBuf}`, 125, y + 16);
            doc.text(`Piso: ${cPis}`, 125, y + 24);

            y += 40; 
        });

        doc.setFontSize(10);
        doc.setTextColor(150, 150, 150);
        doc.text("Generado automáticamente desde Procesos P&B App", 105, 282, { align: "center" });
        doc.text("Diseñado y desarrollado por Brandon Estrada.", 105, 288, { align: "center" });

        const nombreArchivo = `Material_Camion_${dateStr.replace(/\//g, '-')}.pdf`;
        doc.save(nombreArchivo);
    });
}

// 2. PDF ANÁLISIS SEMANAL CM
const btnGuardarAnalisis = document.getElementById("btn-guardar-analisis");
if(btnGuardarAnalisis) {
    btnGuardarAnalisis.addEventListener("click", () => {
        const doc = new window.jspdf.jsPDF();

        // 1. Encabezado del PDF
        doc.setFillColor(17, 17, 17);
        doc.rect(0, 0, 210, 48, 'F'); // Altura ideal para el contenedor negro
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.text("ANÁLISIS CUADRO DE MERMA", 105, 18, { align: "center" });
        
        doc.setFontSize(11);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(180, 180, 180);
        const dateToday = document.getElementById("cm-fecha-hoy") ? document.getElementById("cm-fecha-hoy").textContent : new Date().toLocaleDateString('es-MX');
        doc.text(`PULL&BEAR ANDARES 5344`, 105, 28, { align: "center" });

        // Armar la frase completa para el PDF uniendo los textos y el valor del input
        const diasVal = document.getElementById('cm-dias-input').value || 0;
        const textoComparacion = `${document.getElementById('cm-fecha-hoy').textContent} VS -${diasVal} DÍAS. (${document.getElementById('cm-fecha-pasada').textContent})`;
        
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(255, 255, 255); 
        doc.text(textoComparacion, 105, 38, { align: "center" });
        let currentY = 58; // Margen para empezar las tablas ordenadamente debajo del título
        const tablasHTML = document.querySelectorAll('#section-analisis .table-container');

        tablasHTML.forEach(contenedor => {
            if (currentY > 250) {
                doc.addPage();
                currentY = 20;
            }

            const titulo = contenedor.querySelector('.table-caption').textContent;
            doc.setFont("helvetica", "bold");
            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0);
            doc.text(titulo, 14, currentY);
            currentY += 5;

            const filas = contenedor.querySelectorAll('tbody tr');
            let datosTabla = [];

            filas.forEach(fila => {
                const tipo = fila.cells[0].textContent;
                const pasado = fila.querySelector('.past-val').value || "-";
                const hoy = fila.querySelector('.curr-val').value || "-";
                const diferenciaSpan = fila.querySelector('.cm-diff');
                const diferencia = diferenciaSpan ? diferenciaSpan.textContent : "";
                
                datosTabla.push([tipo, pasado, hoy, diferencia]);
            });

            // Se usa el plugin AutoTable
            doc.autoTable({
                startY: currentY,
                head: [['Indicador', 'Pasado', 'Actual', 'Diferencia']],
                body: datosTabla,
                theme: 'grid',
                headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center' },
                bodyStyles: { halign: 'center', textColor: [40, 40, 40] },
                columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
                margin: { left: 14, right: 14 },
                styles: { fontSize: 10, cellPadding: 3, lineColor: [220, 220, 220] }
            });

            currentY = doc.lastAutoTable.finalY + 15;
        });

        const totalPages = doc.internal.getNumberOfPages();
        for (let i = 1; i <= totalPages; i++) {
            doc.setPage(i);
            doc.setFontSize(10);
            doc.setTextColor(150, 150, 150);
            doc.text("Generado automáticamente desde Procesos P&B App.", 105, 282, { align: "center" });
            doc.text("Diseñado y desarrollado por Brandon Estrada.", 105, 288, { align: "center" });
        }

        const nombreArchivo = `Analisis_CuadroMerma_${dateToday.replace(/\//g, '-')}.pdf`;
        doc.save(nombreArchivo);
    });
}

/* === LÓGICA CUENTA PERSONAS MANUAL === */
let contadorManual = 0;
const manualDisplay = document.getElementById("manual-display");
const btnSum = document.getElementById("btn-sum");
const btnRes = document.getElementById("btn-res");

if(btnSum){
    btnSum.addEventListener("click", () => {
        contadorManual++;
        manualDisplay.textContent = contadorManual;
        if(navigator.vibrate) navigator.vibrate(20);
    });
}
if(btnRes){
    btnRes.addEventListener("click", () => {
        if(contadorManual > 0) contadorManual--;
        manualDisplay.textContent = contadorManual;
        if(navigator.vibrate) navigator.vibrate(20);
    });
}

/* === UTILIDADES DINERO === */
function formatMoney(num) { return num.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
function parseLocaleNumber(stringNumber) { if(!stringNumber) return 0; return parseFloat(stringNumber.replace(/,/g, '')) || 0; }
function formatInputListener(e, callback) {
    let rawVal = e.target.value.replace(/[^0-9]/g, '');
    if(rawVal) e.target.value = Number(rawVal).toLocaleString('es-MX'); else e.target.value = "";
    if(callback) callback();
}

/* === FECHA GLOBAL Y ANALISIS === */
const hoy = new Date();
const meses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
// Fecha Hoy Formato Largo
const fechaStr = `${hoy.getDate()} / ${meses[hoy.getMonth()]} / ${hoy.getFullYear()}`;
document.querySelectorAll(".fecha-dinamica").forEach(el => el.textContent = fechaStr);

// Fecha Hoy Formato Corto para Analisis (DD/MM/YYYY)
const d = String(hoy.getDate()).padStart(2, '0');
const m = String(hoy.getMonth() + 1).padStart(2, '0');
const y = hoy.getFullYear();
document.querySelectorAll(".cm-date-today").forEach(el => el.textContent = `${d}/${m}/${y}`);

// Fecha Pasada (-7 dias)
const pastDate = new Date(hoy);
pastDate.setDate(hoy.getDate() - 14);
const pd = String(pastDate.getDate()).padStart(2, '0');
const pm = String(pastDate.getMonth() + 1).padStart(2, '0');
const py = pastDate.getFullYear();
document.querySelectorAll(".cm-date-past").forEach(el => el.textContent = `${pd}/${pm}/${py}`);

/* === LÓGICA ANALISIS SEMANAL CM === */
function parseCMValue(str) {
    if(!str) return 0;
    return parseFloat(str.replace(/[^0-9.]/g, '')) || 0;
}

function formatCMInput(input, type) {
    let val = input.value.replace(/[^0-9.]/g, ''); 
    if (!val) return;
    let num = parseFloat(val);
    
    if (type === 'money') {
        input.value = "$" + num.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } else if (type === 'percent') {
        input.value = num + "%";
    } else if (type === 'number') {
        input.value = num.toLocaleString('es-MX');
    }
}

function compareAndColor(row) {
    const pastInput = row.querySelector('.past-val');
    const currInput = row.querySelector('.curr-val');
    const diffSpan = row.querySelector('.cm-diff');
    
    if(!pastInput || !currInput || !diffSpan) return;

    currInput.classList.remove('status-ok', 'status-bad');
    diffSpan.textContent = ''; 
    diffSpan.className = 'cm-diff'; 
    
    if(!/[0-9]/.test(pastInput.value) || !/[0-9]/.test(currInput.value)) return;

    const past = parseCMValue(pastInput.value);
    const curr = parseCMValue(currInput.value);
    
    let diff = curr - past;
    let percentage = 0;
    
    if (past !== 0) {
        percentage = (diff / past) * 100;
    } else {
        percentage = curr > 0 ? 100 : 0;
    }

    const sign = diff > 0 ? '+' : '';
    if(curr !== past) {
            diffSpan.textContent = sign + Math.round(percentage) + '%';
    }

    const isInverse = currInput.dataset.inverse === "true";
    let isBetter = false;

    if (isInverse) {
        isBetter = curr > past;
    } else {
        isBetter = curr < past;
    }

    if (curr === past) {
        diffSpan.classList.add('trend-equal');
    } else if (isBetter) {
        currInput.classList.add('status-ok');
        diffSpan.classList.add('trend-good'); 
    } else {
        currInput.classList.add('status-bad');
        diffSpan.classList.add('trend-bad'); 
    }
}

document.querySelectorAll('.cm-input').forEach(inp => {
    inp.addEventListener('focus', (e) => {
        let cleanVal = e.target.value.replace(/[^0-9.]/g, '');
        if(cleanVal) e.target.value = cleanVal;
    });

    inp.addEventListener('blur', (e) => {
        formatCMInput(e.target, e.target.dataset.type);
    });
    
    inp.addEventListener('input', (e) => {
        e.target.value = e.target.value.replace(/[^0-9.]/g, '');
        const row = e.target.closest('tr');
        compareAndColor(row);
    });
});

/* === FONDO FÍSICO ACO === */
const acoContainer = document.getElementById("section-aco");
const acoInputs = acoContainer.querySelectorAll(".money-input");
const acoTotal = document.getElementById("aco-total");
const acoPrev = document.getElementById("aco-previo");
const acoDiff = document.getElementById("aco-diferencia");
const inpNom = document.getElementById("aco-nombre");
const inpCod = document.getElementById("aco-codigo");

// Limitar y formatear Nombre y Código (sin la firma web)
if(inpNom) inpNom.addEventListener("input", (e) => { 
    e.target.value = e.target.value.replace(/[^a-zA-ZñÑáéíóúÁÉÍÓÚ\s]/g, '').toUpperCase(); 
});
if(inpCod) inpCod.addEventListener("input", (e) => { 
    e.target.value = e.target.value.replace(/[^0-9]/g, '').slice(0,6); 
});

function calcAco() {
    let suma = 0;
    acoInputs.forEach(inp => {
        const cant = parseLocaleNumber(inp.value);
        const val = parseFloat(inp.dataset.val);
        suma += (cant * val);
        const row = inp.closest('.money-row');
        const imp = row ? row.querySelector('.aco-importe') : null;
        if (imp) imp.textContent = '$' + formatMoney(cant * val);
    });
    acoTotal.textContent = "$" + formatMoney(suma);
    const diff = suma - parseLocaleNumber(acoPrev.value);
    acoDiff.textContent = "$" + formatMoney(diff);
    acoDiff.style.color = diff < 0 ? "var(--red-alert)" : "#ffffff";
}
acoPrev.addEventListener("input", (e) => formatInputListener(e, calcAco));
acoInputs.forEach(inp => inp.addEventListener("input", (e) => formatInputListener(e, calcAco)));


/* === LÓGICA GENERAR PDF FONDO FÍSICO === */
const btnGuardarAco = document.getElementById("btn-guardar-aco");
if(btnGuardarAco) {
    btnGuardarAco.addEventListener("click", () => {
        const doc = new window.jspdf.jsPDF();

        // 1. Diseño del Encabezado (Sin fondo negro para ahorrar tinta)
        doc.setTextColor(0, 0, 0); // Texto negro
        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.text("FONDO FÍSICO ACO", 105, 22, { align: "center" });
        
        doc.setFontSize(12);
        doc.setFont("helvetica", "normal");
        const dateToday = document.getElementById("aco-fecha").textContent;
        doc.text(`PULL&BEAR ANDARES 5344   |   Fecha: ${dateToday}`, 105, 32, { align: "center" });

        // Línea separadora elegante
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.5);
        doc.line(15, 38, 195, 38);

        // 2. Datos del Empleado
        const nombreEmp = inpNom.value || "NO ESPECIFICADO";
        const codigoEmp = inpCod.value || "------";

        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.text("DATOS DEL EMPLEADO", 105, 50, { align: "center" });
        doc.setFontSize(12);
        doc.setFont("helvetica", "normal");
        doc.text(`${nombreEmp}`, 105, 58, { align: "center" });
        doc.text(`${codigoEmp}`, 105, 65, { align: "center" });

        // 3. Desglose de Efectivo (Tabla estructurada AutoTable)
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.text("DESGLOSE DE EFECTIVO", 105, 80, { align: "center" });

        // Preparar los datos en formato de tabla (Monedas vs Billetes)
        const valoresIzquierda = [1, 2, 5, 10, 20];
        const valoresDerecha = [50, 100, 200, 500, 1000];
        let datosTabla = [];

        for(let i = 0; i < 5; i++) {
            // Obtener datos lado izquierdo (Monedas)
            let valIzq = valoresIzquierda[i];
            let inpIzq = Array.from(acoInputs).find(inp => Number(inp.dataset.val) === valIzq);
            let cantIzq = inpIzq ? (inpIzq.value || "0") : "0";
            let impIzq = "$" + (Number(cantIzq.replace(/,/g,'')) * valIzq).toLocaleString('es-MX', {minimumFractionDigits: 2});

            // Obtener datos lado derecho (Billetes)
            let valDer = valoresDerecha[i];
            let inpDer = Array.from(acoInputs).find(inp => Number(inp.dataset.val) === valDer);
            let cantDer = inpDer ? (inpDer.value || "0") : "0";
            let impDer = "$" + (Number(cantDer.replace(/,/g,'')) * valDer).toLocaleString('es-MX', {minimumFractionDigits: 2});

            datosTabla.push([`$${valIzq}`, cantIzq, impIzq, `$${valDer}`, cantDer, impDer]);
        }

        // Dibujar la tabla
        doc.autoTable({
            startY: 85,
            head: [['Monedas', 'Cantidad', 'Importe', 'Billetes', 'Cantidad', 'Importe']],
            body: datosTabla,
            theme: 'grid',
            headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center' },
            bodyStyles: { halign: 'center', textColor: [40, 40, 40] },
            columnStyles: { 
                0: { fontStyle: 'bold' }, 
                2: { halign: 'right' }, // Importe izquierdo alineado a la derecha
                3: { fontStyle: 'bold' },
                5: { halign: 'right' }  // Importe derecho alineado a la derecha
            },
            margin: { left: 15, right: 15 },
            styles: { fontSize: 11, cellPadding: 4, lineColor: [200, 200, 200] }
        });

        // 4. Totales y Diferencia
        let finalY = doc.lastAutoTable.finalY + 15; // Empezar debajo de la tabla
        const total = acoTotal.textContent;
        const previo = acoPrev.value || "0";
        const diferencia = acoDiff.textContent;

        doc.setDrawColor(200, 200, 200);
        doc.line(40, finalY - 5, 170, finalY - 5);

        doc.setFontSize(16);
        doc.setFont("helvetica", "bold");
        doc.text(`Total: ${total}`, 105, finalY + 5, { align: "center" });
        doc.setFontSize(12);
        doc.setFont("helvetica", "normal");
        doc.text(`Fondo Previo reflejado: $${previo}`, 105, finalY + 15, { align: "center" });
        
        doc.setFont("helvetica", "bold");
        if (diferencia.includes("-")) { doc.setTextColor(180, 0, 0); }
        doc.text(`Diferencia: ${diferencia}`, 105, finalY + 25, { align: "center" });
        doc.setTextColor(0, 0, 0);

        // 5. Línea de Firma
        let signY = finalY + 60;
        doc.setDrawColor(0, 0, 0);
        doc.line(65, signY, 145, signY);
        doc.setFontSize(12);
        doc.text(nombreEmp, 105, signY + 7, { align: "center" });
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 100, 100);
        doc.text(`${codigoEmp}`, 105, signY + 13, { align: "center" });

        // 6. Pie de página
        doc.setFontSize(10);
        doc.setTextColor(150, 150, 150);
        doc.text("Generado automáticamente desde Procesos P&B App.", 105, 282, { align: "center" });
            doc.text("Diseñado y desarrollado por Brandon Estrada.", 105, 288, { align: "center" });

        const nombreArchivo = `Fondo_Fisico_${dateToday.replace(/\s\/\s/g, '-')}.pdf`;
        doc.save(nombreArchivo);
    });
}

});
/* =========================================
   MEJORAS DINÁMICAS (SOLO PRUEBAS)
   1. Animación al bajar (scroll reveal)
   4. Confirmación visual al guardar PDF
   ========================================= */

/* 1. Scroll reveal: cada sección entra con un deslizamiento suave
   cuando llega a la pantalla. Si el navegador no soporta
   IntersectionObserver, se muestra todo de inmediato. */
(function scrollReveal() {
    const secciones = document.querySelectorAll('main, #section-qr, #manual-section, #section-analisis, #section-aco');
    if (!secciones.length) return;
    secciones.forEach(seccion => seccion.classList.add('reveal'));
    if (!('IntersectionObserver' in window)) {
        secciones.forEach(seccion => seccion.classList.add('visible'));
        return;
    }
    const observador = new IntersectionObserver((entradas) => {
        entradas.forEach(entrada => {
            if (entrada.isIntersecting) {
                entrada.target.classList.add('visible');
                observador.unobserve(entrada.target);
            }
        });
    }, { threshold: 0.12 });
    secciones.forEach(seccion => observador.observe(seccion));
})();

/* 4. Confirmación al guardar PDF: el botón dice "Generando…",
   luego "✓ PDF listo" y vuelve a su texto original. No cambia
   nada del PDF, solo da feedback visible al tocarlo. */
['btn-guardar-pdf', 'btn-guardar-analisis', 'btn-guardar-aco'].forEach(idBoton => {
    const boton = document.getElementById(idBoton);
    if (!boton) return;
    boton.addEventListener('click', () => {
        if (boton.disabled) return;
        const textoOriginal = boton.textContent;
        boton.disabled = true;
        boton.textContent = 'Generando…';
        setTimeout(() => { boton.textContent = '✓ PDF listo'; }, 900);
        setTimeout(() => {
            boton.textContent = textoOriginal;
            boton.disabled = false;
        }, 2200);
    });
});

/* =========================================
   CONTEO A DETALLE (SOLO PRUEBAS) — conteo-detalle-logic
   1 bulto = 1.12 cubetas. Reparto 60% Buffer / 40% Piso.
   Plegables Buffer = ceil(cubetas Buffer / 5)
   Plegables Piso = ceil(cubetas Piso / 4)
   Los plegables se redondean hacia arriba para que el
   material nunca se quede corto. No toca la fórmula
   del Conteo simple.
   ========================================= */
(function conteoDetalle() {
    var CUBETAS_POR_BULTO = 1.12;
    var PCT_BUFFER = 0.6;
    var PCT_PISO = 0.4;
    var CUBETAS_BUFFER_PLEGABLE = 5;
    var CUBETAS_PISO_PLEGABLE = 4;

    var modoBtns = document.querySelectorAll('.modo-btn');
    var conteoSimple = document.getElementById('conteo-simple');
    var conteoDetalle = document.getElementById('conteo-detalle');
    var notaSimple = document.getElementById('modo-nota-simple');
    var notaDetalle = document.getElementById('modo-nota-detalle');
    var seasonSwitch = document.querySelector('.season-switch-container');
    if (!modoBtns.length || !conteoSimple || !conteoDetalle) return;

    /* Contador por sección para numerar los albaranes nuevos: 1, 2, 3... */
    var contadores = { senora: 0, caballero: 0 };

    /* Carrusel de albaranes: solo se ve la carta actual, las
       demás quedan apiladas atrás. El índice es por sección. */
    var indiceCarrusel = { senora: 0, caballero: 0 };

    function formatearCubetas(v) {
        return (Math.round(v * 10) / 10).toFixed(1);
    }

    /* Iconos SVG en línea del selector de producto: camiseta =
       Paquetería, chamarra = Cuelga, botita = Calzado. */
    var ICONO_CAMISETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>';
    var ICONO_CHAMARRA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3 4 5l2 4 1.2-.8V19a1 1 0 0 0 1 1h7.6a1 1 0 0 0 1-1V8.2L18 9l2-4-5-2-1.2 2h-3.6L9 3z"/><line x1="12" y1="5" x2="12" y2="20"/></svg>';
    var ICONO_BOTA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h4v8l5.5 2.8a1.5 1.5 0 0 1 .8 1.3V18a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-1.5l3-4.5V3z"/><line x1="5" y1="16" x2="18.3" y2="16"/></svg>';

    function crearFilaAlbaran(seccion) {
        contadores[seccion] += 1;
        var fila = document.createElement('div');
        fila.className = 'albaran-row';
        /* Guarda el número automático (1, 2, 3…) para saber
           después si la fila sigue sin capturar: una fila con
           el número automático sin editar, 0 bultos y 0
           unidades es la fila inicial vacía y no va al PDF. */
        fila.dataset.numeroAuto = String(contadores[seccion]);
        fila.innerHTML =
            '<div class="albaran-campo">' +
                '<label>Nº albarán</label>' +
                '<input class="albaran-numero" type="text" inputmode="text" value="' + contadores[seccion] + '" aria-label="Número de albarán">' +
            '</div>' +
            '<div class="albaran-campo">' +
                '<label>Bultos</label>' +
                '<input class="albaran-bultos" type="number" inputmode="numeric" min="0" placeholder="0" aria-label="Número de bultos">' +
            '</div>' +
            '<div class="albaran-campo">' +
                '<label>Unidades</label>' +
                '<input class="albaran-unidades" type="number" inputmode="numeric" min="0" placeholder="0" aria-label="Número de unidades">' +
            '</div>' +
            '<div class="albaran-campo">' +
                '<label>Origen</label>' +
                '<select class="albaran-origen" aria-label="Origen">' +
                    '<option value="espana">España</option>' +
                    '<option value="mexico">México</option>' +
                '</select>' +
            '</div>' +
            '<div class="albaran-campo albaran-campo-producto">' +
                '<label>Producto</label>' +
                '<div class="producto-opciones" role="group" aria-label="Producto">' +
                    '<button type="button" class="producto-opcion active" data-producto="paqueteria">' + ICONO_CAMISETA + '<span>Paquetería</span></button>' +
                    '<button type="button" class="producto-opcion" data-producto="cuelga">' + ICONO_CHAMARRA + '<span>Cuelga</span></button>' +
                    '<button type="button" class="producto-opcion" data-producto="calzado">' + ICONO_BOTA + '<span>Calzado</span></button>' +
                '</div>' +
                '<input type="hidden" class="albaran-producto" value="paqueteria">' +
            '</div>' +
            '<button type="button" class="albaran-quitar" aria-label="Quitar albarán">×</button>';
        fila.querySelectorAll('input, select').forEach(function (el) {
            el.addEventListener('input', recalcular);
            el.addEventListener('change', recalcular);
        });
        fila.querySelectorAll('.producto-opcion').forEach(function (btn) {
            btn.addEventListener('click', function () {
                fila.querySelectorAll('.producto-opcion').forEach(function (b) { b.classList.toggle('active', b === btn); });
                fila.querySelector('.albaran-producto').value = btn.dataset.producto;
                /* El botón de producto no es un input/select, así
                   que su clic no dispara 'input' ni 'change': sin
                   esto el bloque Total general no se actualizaba
                   al cambiar de producto y quedaba desfasado del
                   PDF (que lee los datos frescos al generarse). */
                recalcular();
            });
        });
        fila.querySelector('.albaran-quitar').addEventListener('click', function () {
            fila.remove();
            actualizarCarrusel(seccion);
            recalcular();
        });
        return fila;
    }

    /* Lee todos los albaranes de una sección: bultos, unidades
       (totales y por origen y por producto) y cubetas/plegables. */
    function leerAlbaranes(seccion) {
        var filas = [];
        document.querySelectorAll('#albaranes-' + seccion + ' .albaran-row').forEach(function (fila) {
            var bultos = Number(fila.querySelector('.albaran-bultos').value) || 0;
            var unidades = Number(fila.querySelector('.albaran-unidades').value) || 0;
            if (bultos < 0) bultos = 0;
            if (unidades < 0) unidades = 0;
            filas.push({
                numero: fila.querySelector('.albaran-numero').value || '-',
                numeroAuto: fila.dataset.numeroAuto || '',
                seccion: seccion,
                origen: fila.querySelector('.albaran-origen').value,
                producto: fila.querySelector('.albaran-producto').value,
                bultos: bultos,
                unidades: unidades
            });
        });
        return filas;
    }

    function leerSeccion(seccion) {
        var bultos = 0, bultosEspana = 0, bultosMexico = 0;
        var unidades = 0, unidadesEspana = 0, unidadesMexico = 0;
        var unidadesPorProducto = { paqueteria: 0, cuelga: 0, calzado: 0 };
        leerAlbaranes(seccion).forEach(function (f) {
            bultos += f.bultos;
            unidades += f.unidades;
            if (f.origen === 'espana') { bultosEspana += f.bultos; unidadesEspana += f.unidades; }
            else { bultosMexico += f.bultos; unidadesMexico += f.unidades; }
            if (unidadesPorProducto[f.producto] !== undefined) unidadesPorProducto[f.producto] += f.unidades;
        });
        var cubetas = bultos * CUBETAS_POR_BULTO;
        var cubetasBuffer = cubetas * PCT_BUFFER;
        var cubetasPiso = cubetas * PCT_PISO;
        return {
            bultos: bultos,
            bultosEspana: bultosEspana,
            bultosMexico: bultosMexico,
            unidades: unidades,
            unidadesEspana: unidadesEspana,
            unidadesMexico: unidadesMexico,
            unidadesPorProducto: unidadesPorProducto,
            cubetas: cubetas,
            cubetasBuffer: cubetasBuffer,
            cubetasPiso: cubetasPiso,
            buffer: Math.ceil(cubetasBuffer / CUBETAS_BUFFER_PLEGABLE),
            piso: Math.ceil(cubetasPiso / CUBETAS_PISO_PLEGABLE)
        };
    }

    /* Plegables por producto: ropa = solo paquetería, cuelga
       aparte y calzado aparte. Cada grupo se redondea hacia
       arriba por separado, porque el material se prepara por
       separado; por eso la suma de los tres grupos puede dar
       hasta 2 plegables más que el total general en cada
       columna (Buffer o Piso). */
    function plegablesPorProducto(producto) {
        var bultos = 0;
        ['senora', 'caballero'].forEach(function (sec) {
            leerAlbaranes(sec).forEach(function (f) {
                if (f.producto === producto) bultos += f.bultos;
            });
        });
        var cubetas = bultos * CUBETAS_POR_BULTO;
        return {
            buffer: Math.ceil((cubetas * PCT_BUFFER) / CUBETAS_BUFFER_PLEGABLE),
            piso: Math.ceil((cubetas * PCT_PISO) / CUBETAS_PISO_PLEGABLE)
        };
    }

    /* Plegables por producto dentro de una sola sección:
       igual que plegablesPorProducto pero solo con los
       albaranes de esa sección. Se usa en las tablas del
       PDF, una por sección. Cada renglón se redondea hacia
       ABAJO (se queda solo con los plegables completos)
       para no inflar el número: las fracciones que sobran
       (.5 de cuelga + .5 de calzado, por ejemplo) se suman
       solo en el total de la sección, que se calcula aparte
       con las cubetas exactas y se redondea hacia arriba. */
    function plegablesPorProductoSeccion(seccion, producto) {
        var bultos = 0;
        leerAlbaranes(seccion).forEach(function (f) {
            if (f.producto === producto) bultos += f.bultos;
        });
        var cubetas = bultos * CUBETAS_POR_BULTO;
        return {
            buffer: Math.floor((cubetas * PCT_BUFFER) / CUBETAS_BUFFER_PLEGABLE),
            piso: Math.floor((cubetas * PCT_PISO) / CUBETAS_PISO_PLEGABLE)
        };
    }

    function pintar(id, valor) {
        var el = document.getElementById(id);
        if (el) el.textContent = valor;
    }

    function recalcular() {
        var s = leerSeccion('senora');
        var c = leerSeccion('caballero');
        pintar('detalle-senora-buffer', s.buffer);
        pintar('detalle-senora-piso', s.piso);
        pintar('detalle-senora-cubetas', formatearCubetas(s.cubetas));
        pintar('detalle-senora-cubetas-buffer', formatearCubetas(s.cubetasBuffer));
        pintar('detalle-senora-cubetas-piso', formatearCubetas(s.cubetasPiso));
        pintar('detalle-senora-bultos', s.bultos);
        pintar('detalle-senora-bultos-espana', s.bultosEspana);
        pintar('detalle-senora-bultos-mexico', s.bultosMexico);
        pintar('detalle-senora-unidades', s.unidades);
        pintar('detalle-caballero-buffer', c.buffer);
        pintar('detalle-caballero-piso', c.piso);
        pintar('detalle-caballero-cubetas', formatearCubetas(c.cubetas));
        pintar('detalle-caballero-cubetas-buffer', formatearCubetas(c.cubetasBuffer));
        pintar('detalle-caballero-cubetas-piso', formatearCubetas(c.cubetasPiso));
        pintar('detalle-caballero-bultos', c.bultos);
        pintar('detalle-caballero-bultos-espana', c.bultosEspana);
        pintar('detalle-caballero-bultos-mexico', c.bultosMexico);
        pintar('detalle-caballero-unidades', c.unidades);
        var cubetasTotal = s.cubetas + c.cubetas;
        var cubetasBufferTotal = cubetasTotal * PCT_BUFFER;
        var cubetasPisoTotal = cubetasTotal * PCT_PISO;
        var totalBufferPlegables = Math.ceil(cubetasBufferTotal / CUBETAS_BUFFER_PLEGABLE);
        var totalPisoPlegables = Math.ceil(cubetasPisoTotal / CUBETAS_PISO_PLEGABLE);
        pintar('detalle-total-buffer', totalBufferPlegables);
        pintar('detalle-total-piso', totalPisoPlegables);
        /* Ruedines: un ruedín por cada plegable del total general,
           sin importar si es de Buffer o de Piso; se calculan desde
           las cubetas totales, igual que la línea del total general,
           para que la línea siempre cuadre (Buffer + Piso = Ruedines). */
        pintar('detalle-total-ruedines', totalBufferPlegables + totalPisoPlegables);
        pintar('detalle-total-cubetas', formatearCubetas(cubetasTotal));
        pintar('detalle-total-cubetas-buffer', formatearCubetas(cubetasBufferTotal));
        pintar('detalle-total-cubetas-piso', formatearCubetas(cubetasPisoTotal));
        pintar('detalle-total-bultos', s.bultos + c.bultos);
        var ropa = plegablesPorProducto('paqueteria');
        var cuelga = plegablesPorProducto('cuelga');
        var calz = plegablesPorProducto('calzado');
        pintar('detalle-total-ropa', 'Buffer ' + ropa.buffer + ' · Piso ' + ropa.piso);
        pintar('detalle-total-cuelga', 'Buffer ' + cuelga.buffer + ' · Piso ' + cuelga.piso);
        pintar('detalle-total-calzado', 'Buffer ' + calz.buffer + ' · Piso ' + calz.piso);
    }

    /* Carrusel: coloca las cartas de una sección — la actual
       al frente, a lo grande; las anteriores apiladas atrás,
       sobresaliendo un poco; las siguientes, detrás también.
       Actualiza contador ("2 de 10"), puntos, flechas y la
       altura del visor. Todas las cartas siguen en el DOM,
       así que el PDF las lee todas, no solo la visible. */
    function actualizarCarrusel(seccion) {
        var lista = document.getElementById('albaranes-' + seccion);
        if (!lista) return;
        var filas = Array.prototype.slice.call(lista.querySelectorAll('.albaran-row'));
        var total = filas.length;
        if (indiceCarrusel[seccion] >= total) indiceCarrusel[seccion] = Math.max(0, total - 1);
        if (indiceCarrusel[seccion] < 0) indiceCarrusel[seccion] = 0;
        var actual = indiceCarrusel[seccion];
        filas.forEach(function (fila, i) {
            var paso = Math.min(Math.abs(i - actual), 3);
            if (i === actual) {
                fila.classList.add('carrusel-actual');
                fila.style.zIndex = '3';
                fila.style.opacity = '1';
                fila.style.transform = 'translateY(0) scale(1)';
                fila.style.pointerEvents = '';
            } else {
                fila.classList.remove('carrusel-actual');
                fila.style.zIndex = String(3 - paso);
                fila.style.opacity = String(Math.max(0.12, 0.55 - 0.13 * (paso - 1)));
                fila.style.transform = 'translateY(' + (-8 * paso) + 'px) scale(' + (1 - 0.03 * paso) + ')';
                fila.style.pointerEvents = 'none';
            }
        });
        /* La altura del visor es la de la carta actual, para
           que el botón "+ Añadir albarán" quede siempre a la
           vista, justo debajo, sin bajar. Si la sección está
           oculta, la altura es 0 y no se toca: se recalcula
           al mostrarla. */
        var cartaActual = filas[actual];
        if (cartaActual && cartaActual.offsetHeight) {
            lista.style.height = (cartaActual.offsetHeight + 16) + 'px';
        } else if (!cartaActual) {
            lista.style.height = '';
        }
        var contador = document.getElementById('carrusel-contador-' + seccion);
        if (contador) contador.textContent = total ? (actual + 1) + ' de ' + total : '0 de 0';
        var puntos = document.getElementById('carrusel-puntos-' + seccion);
        if (puntos) {
            puntos.innerHTML = '';
            filas.forEach(function (fila, i) {
                var punto = document.createElement('button');
                punto.type = 'button';
                punto.className = 'carrusel-punto' + (i === actual ? ' active' : '');
                punto.setAttribute('aria-label', 'Ir al albarán ' + (i + 1));
                punto.addEventListener('click', function () {
                    indiceCarrusel[seccion] = i;
                    actualizarCarrusel(seccion);
                });
                puntos.appendChild(punto);
            });
        }
        document.querySelectorAll('.carrusel-flecha[data-seccion="' + seccion + '"]').forEach(function (btn) {
            var dir = Number(btn.dataset.dir);
            btn.disabled = total === 0 || (dir < 0 && actual === 0) || (dir > 0 && actual >= total - 1);
        });
    }

    /* Botón "+ Añadir albarán" de cada tarjeta: la carta nueva
       queda al frente del carrusel y la anterior se pasa al
       fondo. El botón queda siempre a la vista, debajo del
       carrusel, sin tener que bajar. */
    document.querySelectorAll('.btn-agregar-albaran').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var seccion = btn.dataset.seccion;
            var lista = document.getElementById('albaranes-' + seccion);
            if (!lista) return;
            lista.appendChild(crearFilaAlbaran(seccion));
            indiceCarrusel[seccion] = lista.querySelectorAll('.albaran-row').length - 1;
            actualizarCarrusel(seccion);
            var ultimo = lista.lastElementChild.querySelector('.albaran-bultos');
            if (ultimo) ultimo.focus();
        });
    });

    /* Flechas del carrusel: ‹ albarán anterior, › siguiente. */
    document.querySelectorAll('.carrusel-flecha').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var seccion = btn.dataset.seccion;
            var total = document.querySelectorAll('#albaranes-' + seccion + ' .albaran-row').length;
            indiceCarrusel[seccion] += Number(btn.dataset.dir);
            if (indiceCarrusel[seccion] < 0) indiceCarrusel[seccion] = 0;
            if (indiceCarrusel[seccion] > total - 1) indiceCarrusel[seccion] = Math.max(0, total - 1);
            actualizarCarrusel(seccion);
        });
    });

    /* Deslizar la carta del carrusel: la carta sigue al dedo
       mientras se arrastra y al soltar cambia si el
       deslizamiento fue suficiente; si fue muy corto, vuelve
       a su lugar. Dirección que pidió Brandon: deslizar la
       hoja hacia la derecha AVANZA al siguiente albarán y
       hacia la izquierda REGRESA al anterior. Los botones,
       los puntos y el contador se mantienen y se actualizan
       igual. El gesto no se propaga al cambio de sección.
       El gesto viejo solo escuchaba touchend y sin
       touch-action el navegador se quedaba el deslizamiento
       como scroll (disparaba touchcancel en lugar de
       touchend), así que en el celular nunca cambiaba. */
    document.querySelectorAll('.albaranes-lista').forEach(function (lista) {
        var seccion = lista.id.replace('albaranes-', '');
        var xInicio = null, yInicio = null, pointerId = null;
        var arrastrando = false, reclamado = false, huboArrastre = false;

        function cartaActual() {
            return lista.querySelector('.albaran-row.carrusel-actual');
        }
        function soltar(e, cancelado) {
            if (!arrastrando) return;
            arrastrando = false;
            lista.classList.remove('carrusel-arrastrando');
            if (!reclamado) { xInicio = null; yInicio = null; return; }
            var dx = e.clientX - xInicio;
            xInicio = null;
            yInicio = null;
            var total = lista.querySelectorAll('.albaran-row').length;
            var ancho = lista.clientWidth || 0;
            var umbral = Math.max(50, Math.min(120, ancho * 0.25));
            if (!cancelado && Math.abs(dx) >= umbral) {
                indiceCarrusel[seccion] += dx > 0 ? 1 : -1;
                if (indiceCarrusel[seccion] < 0) indiceCarrusel[seccion] = 0;
                if (indiceCarrusel[seccion] > total - 1) indiceCarrusel[seccion] = Math.max(0, total - 1);
            }
            actualizarCarrusel(seccion);
        }

        /* Los gestos táctiles se detienen aquí para que no
           lleguen al cambio de sección del contenedor. */
        lista.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
        lista.addEventListener('touchend', function (e) { e.stopPropagation(); }, { passive: true });
        lista.addEventListener('touchcancel', function (e) { e.stopPropagation(); }, { passive: true });

        lista.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            xInicio = e.clientX;
            yInicio = e.clientY;
            pointerId = e.pointerId;
            arrastrando = true;
            reclamado = false;
            huboArrastre = false;
        });
        lista.addEventListener('pointermove', function (e) {
            if (!arrastrando || e.pointerId !== pointerId) return;
            var dx = e.clientX - xInicio;
            var dy = e.clientY - yInicio;
            if (!reclamado) {
                if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) {
                    if (Math.abs(dy) > 10) arrastrando = false;
                    return;
                }
                reclamado = true;
                lista.classList.add('carrusel-arrastrando');
                try { lista.setPointerCapture(e.pointerId); } catch (err) {}
            }
            huboArrastre = true;
            var carta = cartaActual();
            if (carta) carta.style.transform = 'translateX(' + dx + 'px) scale(1)';
        });
        lista.addEventListener('pointerup', function (e) { soltar(e, false); });
        lista.addEventListener('pointercancel', function (e) { soltar(e, true); });
        /* Un arrastre que termina sobre un botón no debe
           disparar su clic (por ejemplo la × de quitar). */
        lista.addEventListener('click', function (e) {
            if (huboArrastre) { e.preventDefault(); e.stopPropagation(); huboArrastre = false; }
        }, true);
    });

    /* Al cambiar el tamaño de la pantalla, la altura del
       visor del carrusel se ajusta a la carta que se ve. */
    window.addEventListener('resize', function () {
        ['senora', 'caballero'].forEach(function (seccion) {
            var card = document.querySelector('.detalle-card[data-seccion="' + seccion + '"]');
            if (card && !card.hidden) actualizarCarrusel(seccion);
        });
    });

    /* Selector Conteo simple / Conteo a detalle */
    modoBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
            modoBtns.forEach(function (b) { b.classList.toggle('active', b === btn); });
            var esDetalle = btn.dataset.modo === 'detalle';
            conteoSimple.hidden = esDetalle;
            conteoDetalle.hidden = !esDetalle;
            if (seasonSwitch) seasonSwitch.style.display = esDetalle ? 'none' : '';
            if (notaSimple) notaSimple.hidden = esDetalle;
            if (notaDetalle) notaDetalle.hidden = !esDetalle;
            if (esDetalle) {
                recalcular();
                actualizarCarrusel('senora');
                actualizarCarrusel('caballero');
            }
        });
    });

    /* Iconos de producto dibujados con vectores para el PDF
       (jsPDF no carga SVG): camiseta = Paquetería,
       chamarra = Cuelga (confección), botita = Calzado.
       Dibuja el icono centrado en (cx, cy) con tamaño s,
       con segmentos de línea en coordenadas absolutas. */
    function dibujarIconoPdf(doc, tipo, cx, cy, s) {
        var h = s / 2;
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.45);
        function polilinea(puntos) {
            for (var i = 0; i < puntos.length - 1; i++) {
                doc.line(cx + puntos[i][0] * h, cy + puntos[i][1] * h, cx + puntos[i + 1][0] * h, cy + puntos[i + 1][1] * h);
            }
        }
        if (tipo === 'paqueteria') {
            /* Camiseta: cuello, mangas y cuerpo. */
            polilinea([[-0.45, -0.7], [-0.95, -0.5], [-0.75, 0], [-0.45, -0.2], [-0.45, 1], [0.45, 1], [0.45, -0.2], [0.75, 0], [0.95, -0.5], [0.45, -0.7], [0, -0.35], [-0.45, -0.7]]);
        } else if (tipo === 'cuelga') {
            /* Chamarra: mangas largas, cuello en V y línea central. */
            polilinea([[-0.4, -1], [-1, -0.7], [-0.85, 0.2], [-0.5, 0.1], [-0.5, 1], [0.5, 1], [0.5, 0.1], [0.85, 0.2], [1, -0.7], [0.4, -1], [0, -0.5], [-0.4, -1]]);
            doc.line(cx, cy - 0.5 * h, cx, cy + h);
        } else if (tipo === 'calzado') {
            /* Botita: caña vertical y pie hacia la derecha. */
            polilinea([[-0.35, -1], [0.35, -1], [0.35, 0.1], [1, 0.5], [1, 1], [-0.7, 1], [-0.7, 0.45], [-0.35, 0.1], [-0.35, -1]]);
        }
    }

    /* PDF del Conteo a detalle: arriba los plegables por sección
       en grande; abajo, los albaranes en una tabla por origen
       (España y México), con Señora primero y Caballero después
       con sombreado distinto, y al final de cada tabla los
       totales de unidades por producto, solo con el icono. */
    var btnPdfDetalle = document.getElementById('btn-guardar-pdf-detalle');
    if (btnPdfDetalle) {
        btnPdfDetalle.addEventListener('click', function () {
            var doc = new window.jspdf.jsPDF();
            var dateStr = document.getElementById('cm-fecha-hoy') ? document.getElementById('cm-fecha-hoy').textContent : new Date().toLocaleDateString('es-MX');
            doc.setFillColor(17, 17, 17);
            doc.rect(0, 0, 210, 45, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(22);
            doc.text('MATERIAL DE CAMIÓN', 105, 22, { align: 'center' });
            doc.setFontSize(12);
            doc.setFont('helvetica', 'normal');
            doc.text('PULL&BEAR ANDARES 5344   |   Fecha: ' + dateStr, 105, 32, { align: 'center' });
            doc.text('Conteo a detalle', 105, 40, { align: 'center' });
            doc.setTextColor(0, 0, 0);

            /* --- Plegables por sección, en grande: el desglose
               Buffer / Piso es lo protagonista; el total queda
               como dato pequeño debajo. --- */
            var resS = leerSeccion('senora');
            var resC = leerSeccion('caballero');
            var y = 58;
            [['SEÑORA', resS, 15], ['CABALLERO', resC, 110]].forEach(function (item) {
                var titulo = item[0], r = item[1], x = item[2];
                var totalPlegables = r.buffer + r.piso;
                doc.setFillColor(245, 245, 245);
                doc.setDrawColor(220, 220, 220);
                doc.roundedRect(x, y, 85, 48, 3, 3, 'FD');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(11);
                doc.text('TOTAL PLEGABLES ' + titulo, x + 42.5, y + 8, { align: 'center' });
                /* Separador vertical entre Buffer y Piso. */
                doc.setDrawColor(200, 200, 200);
                doc.line(x + 42.5, y + 14, x + 42.5, y + 40);
                /* Buffer, a la izquierda, con su número en grande. */
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(9);
                doc.text('BUFFER', x + 21.25, y + 19, { align: 'center' });
                doc.setFontSize(22);
                doc.text(String(r.buffer), x + 21.25, y + 31, { align: 'center' });
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8);
                doc.text('plegables', x + 21.25, y + 38, { align: 'center' });
                /* Piso, a la derecha, con su número en grande. */
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(9);
                doc.text('PISO', x + 63.75, y + 19, { align: 'center' });
                doc.setFontSize(22);
                doc.text(String(r.piso), x + 63.75, y + 31, { align: 'center' });
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8);
                doc.text('plegables', x + 63.75, y + 38, { align: 'center' });
                /* Total, como dato pequeño debajo. */
                doc.setFontSize(9);
                doc.setTextColor(100, 100, 100);
                doc.text('Total ' + totalPlegables + ' plegables', x + 42.5, y + 45, { align: 'center' });
                doc.setTextColor(0, 0, 0);
            });
            y += 56;
            var totalCubetas = resS.cubetas + resC.cubetas;
            var totalBuffer = Math.ceil((totalCubetas * PCT_BUFFER) / CUBETAS_BUFFER_PLEGABLE);
            var totalPiso = Math.ceil((totalCubetas * PCT_PISO) / CUBETAS_PISO_PLEGABLE);
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            /* Ruedines: un ruedín por cada plegable del total general;
               se calculan desde las cubetas totales, igual que Buffer
               y Piso de esta misma línea, para que siempre cuadre. */
            var totalRuedines = totalBuffer + totalPiso;
            doc.text('Total general:  Buffer ' + totalBuffer + '  ·  Piso ' + totalPiso + '  ·  Cubetas ' + formatearCubetas(totalCubetas) + '  ·  Ruedines: ' + totalRuedines, 105, y, { align: 'center' });
            doc.setTextColor(0, 0, 0);
            /* Desglose del material por producto y por sección:
               dos tablas lado a lado, una por sección, con Ropa
               (solo paquetería), Cuelga y Calzado, cada una con
               sus plegables de Buffer y de Piso, más el total de
               la sección. Cada renglón se redondea hacia abajo
               (solo plegables completos); el total de la sección
               se calcula con las cubetas exactas y se redondea
               hacia arriba, por eso puede ser mayor que la suma
               de los tres renglones. */
            y += 7;
            var anchoTablaDesglose = 87;
            var yTablasDesglose = y;
            var yFinTablasDesglose = y;
            [['senora', 'SEÑORA', 15], ['caballero', 'CABALLERO', 108]].forEach(function (par) {
                var seccion = par[0], tituloSeccion = par[1], xTabla = par[2];
                var resSec = leerSeccion(seccion);
                var ropaSec = plegablesPorProductoSeccion(seccion, 'paqueteria');
                var cuelgaSec = plegablesPorProductoSeccion(seccion, 'cuelga');
                var calzSec = plegablesPorProductoSeccion(seccion, 'calzado');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(12);
                doc.setFillColor(17, 17, 17);
                doc.setTextColor(255, 255, 255);
                doc.rect(xTabla, yTablasDesglose - 5, anchoTablaDesglose, 10, 'F');
                doc.text(tituloSeccion, xTabla + 4, yTablasDesglose + 2);
                doc.setTextColor(0, 0, 0);
                doc.autoTable({
                    startY: yTablasDesglose + 6,
                    head: [['Producto', 'Buffer', 'Piso']],
                    body: [
                        ['Ropa', String(ropaSec.buffer), String(ropaSec.piso)],
                        ['Cuelga', String(cuelgaSec.buffer), String(cuelgaSec.piso)],
                        ['Calzado', String(calzSec.buffer), String(calzSec.piso)],
                        ['Total ' + (seccion === 'senora' ? 'Señora' : 'Caballero'), String(resSec.buffer), String(resSec.piso)]
                    ],
                    theme: 'grid',
                    tableWidth: anchoTablaDesglose,
                    margin: { left: xTabla, right: 210 - xTabla - anchoTablaDesglose },
                    headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center' },
                    bodyStyles: { halign: 'center', textColor: [40, 40, 40] },
                    styles: { fontSize: 10, cellPadding: 3, lineColor: [220, 220, 220] },
                    didParseCell: function (data) {
                        if (data.section === 'body' && data.row.index === 3) {
                            data.cell.styles.fontStyle = 'bold';
                            data.cell.styles.fillColor = [240, 240, 240];
                        }
                    }
                });
                yFinTablasDesglose = Math.max(yFinTablasDesglose, doc.lastAutoTable.finalY);
            });
            y = yFinTablasDesglose + 4;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(100, 100, 100);
            doc.text('Cada renglón muestra solo plegables completos (se redondea hacia abajo).', 105, y, { align: 'center' });
            y += 4;
            doc.text('El total de la sección se calcula con las cubetas exactas, por eso puede ser mayor que la suma de los tres renglones.', 105, y, { align: 'center' });
            doc.setTextColor(0, 0, 0);
            y += 8;

            /* --- Tablas por origen --- */
            /* Una fila está vacía si no tiene número útil (sigue
               con el número automático 1, 2, 3… sin editar),
               0 bultos y 0 unidades: es la fila inicial sin
               capturar y no va al PDF. */
            function filaAlbaranVacia(f) {
                var sinNumeroUtil = !f.numero || f.numero === '-' || f.numero === f.numeroAuto;
                return sinNumeroUtil && f.bultos === 0 && f.unidades === 0;
            }
            var nombresProducto = { paqueteria: 'Paquetería', cuelga: 'Cuelga', calzado: 'Calzado' };
            [['espana', 'ESPAÑA'], ['mexico', 'MÉXICO']].forEach(function (origenPar) {
                var origen = origenPar[0], tituloOrigen = origenPar[1];
                var filasOrigen = [];
                ['senora', 'caballero'].forEach(function (seccion) {
                    leerAlbaranes(seccion).forEach(function (f) {
                        if (f.origen === origen && !filaAlbaranVacia(f)) filasOrigen.push(f);
                    });
                });
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(14);
                doc.setFillColor(17, 17, 17);
                doc.setTextColor(255, 255, 255);
                doc.rect(15, y - 6, 180, 11, 'F');
                doc.text(tituloOrigen, 20, y + 2);
                doc.setTextColor(0, 0, 0);
                y += 12;
                if (!filasOrigen.length) {
                    doc.setFontSize(11);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(120, 120, 120);
                    doc.text('Sin albaranes capturados.', 20, y);
                    doc.setTextColor(0, 0, 0);
                    y += 8;
                } else {
                    var cuerpo = filasOrigen.map(function (f) {
                        return [
                            f.numero,
                            f.seccion === 'senora' ? 'Señora' : 'Caballero',
                            nombresProducto[f.producto] || f.producto,
                            String(f.bultos),
                            String(f.unidades)
                        ];
                    });
                    doc.autoTable({
                        startY: y,
                        head: [['Nº albarán', 'Sección', 'Producto', 'Bultos', 'Unidades']],
                        body: cuerpo,
                        theme: 'grid',
                        headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center' },
                        bodyStyles: { halign: 'center', textColor: [40, 40, 40] },
                        margin: { left: 15, right: 15 },
                        styles: { fontSize: 10, cellPadding: 3, lineColor: [220, 220, 220] },
                        didParseCell: function (data) {
                            if (data.section === 'body') {
                                var esCaballero = filasOrigen[data.row.index].seccion === 'caballero';
                                data.cell.styles.fillColor = esCaballero ? [232, 240, 248] : [255, 255, 255];
                            }
                        }
                    });
                    y = doc.lastAutoTable.finalY + 6;
                }
                /* Totales del origen: unidades y por producto,
                   solo con el icono y el número. */
                var totUnidades = 0;
                var totProducto = { paqueteria: 0, cuelga: 0, calzado: 0 };
                filasOrigen.forEach(function (f) {
                    totUnidades += f.unidades;
                    if (totProducto[f.producto] !== undefined) totProducto[f.producto] += f.unidades;
                });
                var altoFranja = 16;
                doc.setFillColor(245, 245, 245);
                doc.setDrawColor(220, 220, 220);
                doc.roundedRect(15, y, 180, altoFranja, 2, 2, 'FD');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(11);
                doc.text('Total unidades: ' + totUnidades, 20, y + 10.5);
                var xIcono = 105;
                [['cuelga', 'confección'], ['calzado', 'calzado'], ['paqueteria', 'paquetería']].forEach(function (par) {
                    var tipo = par[0];
                    dibujarIconoPdf(doc, tipo, xIcono, y + altoFranja / 2, 9);
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(12);
                    doc.text(String(totProducto[tipo]), xIcono + 7, y + 10.5);
                    xIcono += 28;
                });
                y += altoFranja + 12;
            });

            /* --- Resumen de totales al final: bultos y unidades
               por sección y por origen, con el desglose por
               producto (bultos · unidades) y el total sumado. --- */
            var resumenFilas = [];
            [['senora', 'Señora'], ['caballero', 'Caballero']].forEach(function (secPar) {
                var sec = secPar[0], nombreSec = secPar[1];
                var porOrigen = {};
                [['espana', 'España'], ['mexico', 'México']].forEach(function (o) {
                    porOrigen[o[0]] = { nombre: o[1], bultos: 0, unidades: 0, bultosProd: { paqueteria: 0, cuelga: 0, calzado: 0 }, udsProd: { paqueteria: 0, cuelga: 0, calzado: 0 } };
                });
                leerAlbaranes(sec).forEach(function (f) {
                    var r = porOrigen[f.origen];
                    if (!r) return;
                    r.bultos += f.bultos;
                    r.unidades += f.unidades;
                    if (r.bultosProd[f.producto] !== undefined) {
                        r.bultosProd[f.producto] += f.bultos;
                        r.udsProd[f.producto] += f.unidades;
                    }
                });
                ['espana', 'mexico'].forEach(function (o) {
                    var r = porOrigen[o];
                    resumenFilas.push({ seccion: nombreSec, origen: r.nombre, bultos: r.bultos, unidades: r.unidades, bp: r.bultosProd, up: r.udsProd, clase: 'origen' });
                });
                var tot = { bultos: 0, unidades: 0, bultosProd: { paqueteria: 0, cuelga: 0, calzado: 0 }, udsProd: { paqueteria: 0, cuelga: 0, calzado: 0 } };
                ['espana', 'mexico'].forEach(function (o) {
                    var r = porOrigen[o];
                    tot.bultos += r.bultos;
                    tot.unidades += r.unidades;
                    ['paqueteria', 'cuelga', 'calzado'].forEach(function (p) { tot.bultosProd[p] += r.bultosProd[p]; tot.udsProd[p] += r.udsProd[p]; });
                });
                resumenFilas.push({ seccion: nombreSec, origen: 'Total', bultos: tot.bultos, unidades: tot.unidades, bp: tot.bultosProd, up: tot.udsProd, clase: 'total-seccion' });
            });
            var granTot = { bultos: 0, unidades: 0, bultosProd: { paqueteria: 0, cuelga: 0, calzado: 0 }, udsProd: { paqueteria: 0, cuelga: 0, calzado: 0 } };
            resumenFilas.forEach(function (r) {
                if (r.clase !== 'total-seccion') return;
                granTot.bultos += r.bultos;
                granTot.unidades += r.unidades;
                ['paqueteria', 'cuelga', 'calzado'].forEach(function (p) { granTot.bultosProd[p] += r.bp[p]; granTot.udsProd[p] += r.up[p]; });
            });
            resumenFilas.push({ seccion: 'TOTAL GENERAL', origen: '', bultos: granTot.bultos, unidades: granTot.unidades, bp: granTot.bultosProd, up: granTot.udsProd, clase: 'total-general' });

            /* Si ya no cabe en la hoja, el resumen empieza en una hoja nueva. */
            if (y > 190) { doc.addPage(); y = 20; }
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.setFillColor(17, 17, 17);
            doc.setTextColor(255, 255, 255);
            doc.rect(15, y - 6, 180, 11, 'F');
            doc.text('RESUMEN DE TOTALES', 20, y + 2);
            doc.setTextColor(0, 0, 0);
            y += 12;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(100, 100, 100);
            doc.text('En Paquetería, Cuelga y Calzado: b = bultos, u = unidades.', 20, y);
            doc.setTextColor(0, 0, 0);
            y += 6;
            doc.autoTable({
                startY: y,
                head: [['Sección', 'Origen', 'Bultos', 'Unidades', 'Paquetería', 'Cuelga', 'Calzado']],
                body: resumenFilas.map(function (r) {
                    return [
                        r.seccion,
                        r.origen,
                        String(r.bultos),
                        String(r.unidades),
                        r.bp.paqueteria + ' b · ' + r.up.paqueteria + ' u',
                        r.bp.cuelga + ' b · ' + r.up.cuelga + ' u',
                        r.bp.calzado + ' b · ' + r.up.calzado + ' u'
                    ];
                }),
                theme: 'grid',
                headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center' },
                bodyStyles: { halign: 'center', textColor: [40, 40, 40] },
                margin: { left: 15, right: 15 },
                styles: { fontSize: 10, cellPadding: 3, lineColor: [220, 220, 220] },
                didParseCell: function (data) {
                    if (data.section !== 'body') return;
                    var fila = resumenFilas[data.row.index];
                    if (fila.clase === 'total-seccion') {
                        data.cell.styles.fillColor = [235, 235, 235];
                        data.cell.styles.fontStyle = 'bold';
                    } else if (fila.clase === 'total-general') {
                        data.cell.styles.fillColor = [210, 210, 210];
                        data.cell.styles.fontStyle = 'bold';
                    } else if (fila.seccion === 'Caballero') {
                        data.cell.styles.fillColor = [232, 240, 248];
                    }
                }
            });
            y = doc.lastAutoTable.finalY + 6;

            doc.setFontSize(10);
            doc.setTextColor(150, 150, 150);
            doc.text('Generado automáticamente desde Procesos P&B App', 105, 282, { align: 'center' });
            doc.text('Diseñado y desarrollado por Brandon Estrada.', 105, 288, { align: 'center' });
            var textoOriginal = btnPdfDetalle.textContent;
            btnPdfDetalle.disabled = true;
            btnPdfDetalle.textContent = 'Generando…';
            doc.save('Material_Camion_Detalle_' + dateStr.replace(/\//g, '-') + '.pdf');
            setTimeout(function () { btnPdfDetalle.textContent = '✓ PDF listo'; }, 900);
            setTimeout(function () {
                btnPdfDetalle.textContent = textoOriginal;
                btnPdfDetalle.disabled = false;
            }, 2200);
        });
    }

    /* Una fila inicial por sección para que el formulario
       ya se vea listo al entrar al detalle. */
    ['senora', 'caballero'].forEach(function (seccion) {
        var lista = document.getElementById('albaranes-' + seccion);
        if (lista) lista.appendChild(crearFilaAlbaran(seccion));
        actualizarCarrusel(seccion);
    });
    recalcular();
})();

/* =========================================
   PISTA DE SECCIÓN (SOLO PRUEBAS)
   Señora / Caballero ya no son dos botones:
   es una línea de seguimiento, como la de un
   envío, con Señora en un extremo, Caballero
   en el otro y una flechita simple que se mueve
   por la línea hasta la sección en la que estás.
   La flecha se puede agarrar y arrastrar por la
   línea (a la derecha, Caballero; a la izquierda,
   Señora), o se cambia tocando Señora o Caballero,
   o deslizando de izquierda a derecha sobre la
   pista o sobre la tarjeta. La sección oculta
   conserva sus datos; solo cambia la vista.
   ========================================= */
(function pistaSeccion() {
    function animarEntrada(el, desdeDerecha) {
        if (!el) return;
        el.classList.remove('seccion-entra-derecha', 'seccion-entra-izquierda');
        void el.offsetWidth; /* reinicia la animación */
        el.classList.add(desdeDerecha ? 'seccion-entra-derecha' : 'seccion-entra-izquierda');
    }

    function mostrarSeccion(ambito, seccion) {
        var track = document.querySelector('.seccion-track[data-ambito="' + ambito + '"]');
        if (track) {
            track.classList.toggle('en-caballero', seccion === 'caballero');
            track.querySelectorAll('.track-label').forEach(function (label) {
                label.classList.toggle('active', label.dataset.seccion === seccion);
            });
            var flecha = track.querySelector('.track-flecha');
            if (flecha) {
                flecha.setAttribute('aria-valuenow', seccion === 'caballero' ? '1' : '0');
                flecha.setAttribute('aria-valuetext', seccion === 'caballero' ? 'Caballero' : 'Señora');
            }
        }
        var haciaCaballero = seccion === 'caballero';
        if (ambito === 'simple') {
            var cardSenora = document.getElementById('card-senora');
            var cardCaballero = document.getElementById('card-caballero');
            var visible = haciaCaballero ? cardCaballero : cardSenora;
            if (cardSenora) cardSenora.hidden = haciaCaballero;
            if (cardCaballero) cardCaballero.hidden = !haciaCaballero;
            animarEntrada(visible, haciaCaballero);
        } else if (ambito === 'detalle') {
            document.querySelectorAll('.detalle-card').forEach(function (card) {
                var esVisible = card.dataset.seccion === seccion;
                card.hidden = !esVisible;
                if (esVisible) animarEntrada(card, haciaCaballero);
            });
            /* El carrusel de la sección que se ve recalcula su altura. */
            window.dispatchEvent(new Event('resize'));
        }
    }

    /* Toque en Señora o Caballero de la pista. */
    document.querySelectorAll('.track-label').forEach(function (label) {
        label.addEventListener('click', function () {
            var track = label.closest('.seccion-track');
            if (track) mostrarSeccion(track.dataset.ambito, label.dataset.seccion);
        });
    });

    /* Deslizar sobre la pista también cambia de sección. */
    document.querySelectorAll('.seccion-track').forEach(function (track) {
        var xInicio = null, yInicio = null;
        track.addEventListener('touchstart', function (e) {
            e.stopPropagation();
            var t = e.changedTouches[0];
            xInicio = t.clientX;
            yInicio = t.clientY;
        }, { passive: true });
        track.addEventListener('touchend', function (e) {
            e.stopPropagation();
            if (xInicio === null) return;
            /* Si el gesto empezó agarrando la flecha o la
               línea, el arrastre ya decide la sección. La marca
               se consume aquí: terminar() no la borra en el
               pointerup porque el touchend llega después. */
            if (track.dataset.gestoFlecha === '1') { xInicio = null; yInicio = null; delete track.dataset.gestoFlecha; return; }
            var t = e.changedTouches[0];
            var dx = t.clientX - xInicio;
            var dy = t.clientY - yInicio;
            xInicio = null;
            yInicio = null;
            if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
            mostrarSeccion(track.dataset.ambito, dx < 0 ? 'caballero' : 'senora');
        }, { passive: true });
    });

    /* Arrastrar la flecha por la línea cambia de sección:
       a la derecha, Caballero; a la izquierda, Señora.
       Al soltar, la flecha queda en la sección que toca.
       Un toque corto sobre la flecha cambia a la otra
       sección. También se puede agarrar desde la línea:
       la flecha salta primero a donde se tocó y de ahí
       se arrastra. Con teclado, flechas izquierda y
       derecha cambian de sección. */
    document.querySelectorAll('.seccion-track').forEach(function (track) {
        var linea = track.querySelector('.track-line');
        var flecha = track.querySelector('.track-flecha');
        var relleno = track.querySelector('.track-fill');
        if (!linea || !flecha) return;
        var arrastrando = false;
        var xInicio = 0, leftInicio = 0, recorrido = 0, seMovio = false;

        function limite() { return Math.max(0, linea.clientWidth - flecha.offsetWidth); }
        function pintarEn(px) {
            var max = limite();
            var x = Math.max(0, Math.min(max, px));
            flecha.style.left = x + 'px';
            if (relleno) relleno.style.width = ((x + flecha.offsetWidth / 2) / Math.max(1, linea.clientWidth)) * 100 + '%';
            return x;
        }
        function terminar() {
            if (!arrastrando) return;
            arrastrando = false;
            track.classList.remove('arrastrando');
            /* No borrar la marca todavía: el touchend que sigue
               al pointerup llega unos ms después y, si la marca
               ya no está, el gesto de la pista decide de nuevo
               con el dx del toque y revierte el cambio que el
               arrastre acaba de hacer (a la derecha es Señora
               para ese gesto). Se borra sola a los 500 ms y el
               touchend también la consume al verla. */
            setTimeout(function () { delete track.dataset.gestoFlecha; }, 500);
            var max = limite();
            var alFinal = max > 0 && parseFloat(flecha.style.left || '0') >= max / 2;
            flecha.style.left = '';
            if (relleno) relleno.style.width = '';
            var destino;
            if (!seMovio) {
                destino = track.classList.contains('en-caballero') ? 'senora' : 'caballero';
            } else {
                destino = alFinal ? 'caballero' : 'senora';
            }
            mostrarSeccion(track.dataset.ambito, destino);
        }

        linea.addEventListener('pointerdown', function (e) {
            e.preventDefault();
            e.stopPropagation();
            track.dataset.gestoFlecha = '1';
            var rect = linea.getBoundingClientRect();
            var x = e.clientX - rect.left;
            var desdeFlecha = flecha.contains(e.target);
            var pos = desdeFlecha
                ? (parseFloat(window.getComputedStyle(flecha).left) || 0)
                : Math.max(0, Math.min(limite(), x - flecha.offsetWidth / 2));
            arrastrando = true;
            seMovio = false;
            xInicio = e.clientX;
            leftInicio = pos;
            recorrido = 0;
            track.classList.add('arrastrando');
            pintarEn(pos);
            try { linea.setPointerCapture(e.pointerId); } catch (err) {}
        });
        linea.addEventListener('pointermove', function (e) {
            if (!arrastrando) return;
            var dx = e.clientX - xInicio;
            recorrido = Math.max(recorrido, Math.abs(dx));
            if (recorrido > 6) seMovio = true;
            pintarEn(leftInicio + dx);
        });
        linea.addEventListener('pointerup', terminar);
        linea.addEventListener('pointercancel', terminar);
        flecha.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowRight') { e.preventDefault(); mostrarSeccion(track.dataset.ambito, 'caballero'); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); mostrarSeccion(track.dataset.ambito, 'senora'); }
        });
    });

    /* Deslizar sobre la tarjeta cambia de sección: a la
       izquierda, Caballero; a la derecha, Señora. El
       carrusel de albaranes detiene su propio gesto para
       que no se mezclen. */
    [['conteo-simple', 'simple'], ['conteo-detalle', 'detalle']].forEach(function (par) {
        var contenedor = document.getElementById(par[0]);
        if (!contenedor) return;
        var xInicio = null, yInicio = null;
        contenedor.addEventListener('touchstart', function (e) {
            var t = e.changedTouches[0];
            xInicio = t.clientX;
            yInicio = t.clientY;
        }, { passive: true });
        contenedor.addEventListener('touchend', function (e) {
            if (xInicio === null) return;
            var t = e.changedTouches[0];
            var dx = t.clientX - xInicio;
            var dy = t.clientY - yInicio;
            xInicio = null;
            yInicio = null;
            if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy)) return;
            mostrarSeccion(par[1], dx < 0 ? 'caballero' : 'senora');
        }, { passive: true });
    });

    /* Al cargar, solo se ve Señora en ambos conteos. */
    var cardCaballero = document.getElementById('card-caballero');
    if (cardCaballero) cardCaballero.hidden = true;
    document.querySelectorAll('.detalle-card').forEach(function (card) {
        card.hidden = card.dataset.seccion !== 'senora';
    });
})();

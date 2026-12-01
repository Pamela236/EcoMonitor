-- Usuario de solo lectura para la API de la página.
-- Córrelo UNA vez en Aiven conectado como avnadmin (por ejemplo desde MySQL Workbench).
-- Cambia la contraseña por una larga y aleatoria; guárdala solo en tu .env.
-- Solo puede leer las tablas de sensores, actuadores, NodeMCU, zonas y alertas.
-- NO tiene acceso a Empleado (contraseñas, correos y teléfonos), Asignacion_turno ni Orden_Trabajo.

CREATE USER IF NOT EXISTS 'ecomonitor_lectura'@'%' IDENTIFIED BY 'CAMBIA_ESTA_CONTRASENA';

GRANT SELECT ON EcoMonitor.Zona               TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Node_mcu           TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Alerta             TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Lectura_infrarrojo TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Lectura_flama      TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Lectura_humedad    TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Lectura_luz        TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Lectura_aire       TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Activacion_servo   TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Activacion_buzzer  TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Activacion_bomba   TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Activacion_led     TO 'ecomonitor_lectura'@'%';
GRANT SELECT ON EcoMonitor.Actualizacion_lcd  TO 'ecomonitor_lectura'@'%';

-- Aiven exige SSL; con esto el usuario tampoco puede conectarse sin cifrado
ALTER USER 'ecomonitor_lectura'@'%' REQUIRE SSL;

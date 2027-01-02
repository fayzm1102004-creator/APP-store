START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20270102003730_AddShipmentCommissionSnapshot') THEN
    ALTER TABLE "Shipments" ADD "CommissionAmount" numeric(18,2);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20270102003730_AddShipmentCommissionSnapshot') THEN
    ALTER TABLE "Shipments" ADD "CommissionRate" numeric(5,4);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20270102003730_AddShipmentCommissionSnapshot') THEN
    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
    VALUES ('20270102003730_AddShipmentCommissionSnapshot', '10.0.5');
    END IF;
END $EF$;
COMMIT;


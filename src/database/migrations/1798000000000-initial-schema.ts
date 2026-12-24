import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Reproduz o schema que o `synchronize` criava. O `IF NOT EXISTS` permite que
 * bancos criados antes das migrations entrem no histórico sem erro.
 */
export class InitialSchema1798000000000 implements MigrationInterface {
  name = 'InitialSchema1798000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE TABLE IF NOT EXISTS `users` (`id` varchar(36) NOT NULL, `name` varchar(255) NOT NULL, `email` varchar(255) NOT NULL, `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), `updatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX `IDX_97672ac88f789774dd47f7c8be` (`email`), PRIMARY KEY (`id`)) ENGINE=InnoDB',
    );
    await queryRunner.query(
      "CREATE TABLE IF NOT EXISTS `monitor_targets` (`id` varchar(36) NOT NULL, `name` varchar(255) NOT NULL, `type` enum ('HTTP', 'PING', 'TCP') NOT NULL, `address` varchar(255) NOT NULL, `intervalSeconds` int NOT NULL DEFAULT '60', `alertOnDown` tinyint NOT NULL DEFAULT 1, `alertOnUp` tinyint NOT NULL DEFAULT 1, `alertOnFlapping` tinyint NOT NULL DEFAULT 0, `currentStatus` enum ('UP', 'DOWN', 'FLAPPING') NOT NULL DEFAULT 'UP', `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), `updatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), `userId` varchar(36) NULL, PRIMARY KEY (`id`), CONSTRAINT `FK_108a3336af3ac771281001b9fc6` FOREIGN KEY (`userId`) REFERENCES `users`(`id`)) ENGINE=InnoDB",
    );
    await queryRunner.query(
      "CREATE TABLE IF NOT EXISTS `outbound_destinations` (`id` varchar(36) NOT NULL, `name` varchar(255) NOT NULL, `platform` enum ('DISCORD', 'TELEGRAM') NOT NULL, `platformChannelId` varchar(255) NOT NULL, `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), `updatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), `userId` varchar(36) NULL, PRIMARY KEY (`id`), CONSTRAINT `FK_c96be8a8c895c4923f868015c7f` FOREIGN KEY (`userId`) REFERENCES `users`(`id`)) ENGINE=InnoDB",
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE `outbound_destinations`');
    await queryRunner.query('DROP TABLE `monitor_targets`');
    await queryRunner.query('DROP TABLE `users`');
  }
}

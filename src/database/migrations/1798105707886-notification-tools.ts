import { MigrationInterface, QueryRunner } from 'typeorm';

export class NotificationTools1798105707886 implements MigrationInterface {
  name = 'NotificationTools1798105707886';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`heartbeats\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(255) NOT NULL, \`intervalMinutes\` int NOT NULL, \`lastSignalAt\` datetime NOT NULL, \`isLate\` tinyint NOT NULL DEFAULT 0, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`destinationId\` varchar(36) NOT NULL, UNIQUE INDEX \`IDX_3492b49a7872388717d1267847\` (\`destinationId\`, \`name\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `ALTER TABLE \`outbound_destinations\` ADD \`mentionRoleId\` varchar(255) NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE \`outbound_destinations\` ADD \`dailySummary\` tinyint NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE \`monitor_targets\` ADD \`checkCount\` int NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE \`monitor_targets\` ADD \`failedCheckCount\` int NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE \`webhook_routes\` ADD \`eventCount\` int NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE \`webhook_routes\` ADD \`errorCount\` int NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE \`heartbeats\` ADD CONSTRAINT \`FK_1a5b74dc0163d287a9666f3ed08\` FOREIGN KEY (\`destinationId\`) REFERENCES \`outbound_destinations\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`heartbeats\` DROP FOREIGN KEY \`FK_1a5b74dc0163d287a9666f3ed08\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`webhook_routes\` DROP COLUMN \`errorCount\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`webhook_routes\` DROP COLUMN \`eventCount\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`monitor_targets\` DROP COLUMN \`failedCheckCount\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`monitor_targets\` DROP COLUMN \`checkCount\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`outbound_destinations\` DROP COLUMN \`dailySummary\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`outbound_destinations\` DROP COLUMN \`mentionRoleId\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_3492b49a7872388717d1267847\` ON \`heartbeats\``,
    );
    await queryRunner.query(`DROP TABLE \`heartbeats\``);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class NotificationHub1798000001000 implements MigrationInterface {
  name = 'NotificationHub1798000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`webhook_routes\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(255) NOT NULL, \`tokenHash\` char(64) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`destinationId\` varchar(36) NOT NULL, UNIQUE INDEX \`IDX_f5d804585eaee693597ade4c3a\` (\`destinationId\`, \`name\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `ALTER TABLE \`monitor_targets\` ADD \`destinationId\` varchar(36) NULL`,
    );
    // O antigo /configurar gravava o mesmo canal mais de uma vez, o que impediria o índice único.
    await queryRunner.query(
      `DELETE duplicate FROM \`outbound_destinations\` duplicate INNER JOIN \`outbound_destinations\` original ON original.\`platform\` = duplicate.\`platform\` AND original.\`platformChannelId\` = duplicate.\`platformChannelId\` AND original.\`id\` < duplicate.\`id\``,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX \`IDX_9d96ab7f80f75f8f0ea18b34d6\` ON \`outbound_destinations\` (\`platform\`, \`platformChannelId\`)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX \`IDX_2313253cf8e5713d849cfb78ae\` ON \`monitor_targets\` (\`destinationId\`, \`name\`)`,
    );
    await queryRunner.query(
      `ALTER TABLE \`monitor_targets\` ADD CONSTRAINT \`FK_09aee2344883613ac5f3e3d06fe\` FOREIGN KEY (\`destinationId\`) REFERENCES \`outbound_destinations\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`webhook_routes\` ADD CONSTRAINT \`FK_87fa8e687b56953442dedeb2eb2\` FOREIGN KEY (\`destinationId\`) REFERENCES \`outbound_destinations\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`webhook_routes\` DROP FOREIGN KEY \`FK_87fa8e687b56953442dedeb2eb2\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`monitor_targets\` DROP FOREIGN KEY \`FK_09aee2344883613ac5f3e3d06fe\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_2313253cf8e5713d849cfb78ae\` ON \`monitor_targets\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_9d96ab7f80f75f8f0ea18b34d6\` ON \`outbound_destinations\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`monitor_targets\` DROP COLUMN \`destinationId\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_f5d804585eaee693597ade4c3a\` ON \`webhook_routes\``,
    );
    await queryRunner.query(`DROP TABLE \`webhook_routes\``);
  }
}

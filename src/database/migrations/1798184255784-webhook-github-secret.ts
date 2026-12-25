import { MigrationInterface, QueryRunner } from 'typeorm';

export class WebhookGithubSecret1798184255784 implements MigrationInterface {
  name = 'WebhookGithubSecret1798184255784';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`webhook_routes\` ADD \`githubSecret\` varchar(255) NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`webhook_routes\` DROP COLUMN \`githubSecret\``,
    );
  }
}

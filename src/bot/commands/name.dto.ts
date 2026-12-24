import { StringOption } from 'necord';

export class NameDto {
  @StringOption({
    name: 'nome',
    description: 'Nome de identificação, único neste canal',
    required: true,
    max_length: 100,
  })
  readonly name: string;
}

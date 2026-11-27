import { IsNotEmpty, IsString } from 'class-validator';

export class UploadTaskDocumentDto {
  @IsString()
  @IsNotEmpty()
  nombreArchivo!: string;
}

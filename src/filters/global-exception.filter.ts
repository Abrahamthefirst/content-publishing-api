import {
  ArgumentsHost,
  ExceptionFilter,
  Catch,
  HttpException,
} from "@nestjs/common";
import { Response } from "express";

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      console.log("Exception inception: ", exception.message);

      response.status(status);
      response.json({ message: exception.message, statusCode: status, error: exception.name });
    }
  }
}

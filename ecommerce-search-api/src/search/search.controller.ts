import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SearchService } from './search.service';
import { SearchDto } from './search.dto';

@ApiTags('search')
@Controller('products')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  // NOTE: this route must be registered BEFORE ProductsController's
  // GET /products/:id, otherwise "search" would be treated as an id.
  // AppModule imports SearchModule before ProductsModule for that reason.
  @Get('search')
  search(@Query() dto: SearchDto) {
    return this.searchService.search(dto);
  }
}

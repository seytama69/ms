import { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, X, Filter } from 'lucide-react';

interface EmailSearchProps {
  onSearch: (filters: EmailFilters) => void;
  className?: string;
}

export interface EmailFilters {
  search?: string;
  sender?: string;
  status?: string;
}

export function EmailSearch({ onSearch, className }: EmailSearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [senderFilter, setSenderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [showFilters, setShowFilters] = useState(false);

  // Debounced search effect
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch({
        search: searchTerm || undefined,
        sender: senderFilter || undefined,
        status: statusFilter || undefined,
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, senderFilter, statusFilter, onSearch]);

  const clearFilters = () => {
    setSearchTerm('');
    setSenderFilter('');
    setStatusFilter('pending');
    setShowFilters(false);
  };

  const hasActiveFilters = searchTerm || senderFilter || statusFilter !== 'pending';

  return (
    <div className={`space-y-3 ${className}`} data-testid="email-search">
      {/* Main search bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
        <Input
          type="text"
          placeholder="Rechercher par sujet, expéditeur..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 pr-20"
          data-testid="search-input"
        />
        <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center space-x-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className={`h-6 px-2 ${showFilters ? 'bg-accent' : ''}`}
            data-testid="toggle-filters-button"
          >
            <Filter className="w-3 h-3" />
          </Button>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="h-6 px-2 text-muted-foreground hover:text-foreground"
              data-testid="clear-filters-button"
            >
              <X className="w-3 h-3" />
            </Button>
          )}
        </div>
      </div>

      {/* Advanced filters */}
      {showFilters && (
        <div className="bg-card border border-border rounded-lg p-4 space-y-4" data-testid="advanced-filters">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Sender filter */}
            <div>
              <label className="block text-sm font-medium mb-2">Expéditeur</label>
              <Input
                type="text"
                placeholder="Filtrer par expéditeur..."
                value={senderFilter}
                onChange={(e) => setSenderFilter(e.target.value)}
                data-testid="sender-filter-input"
              />
            </div>

            {/* Status filter */}
            <div>
              <label className="block text-sm font-medium mb-2">Statut</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger data-testid="status-filter-select">
                  <SelectValue placeholder="Sélectionner un statut" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">En attente</SelectItem>
                  <SelectItem value="kept">Conservés</SelectItem>
                  <SelectItem value="deleted">Supprimés</SelectItem>
                  <SelectItem value="">Tous</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Quick filters */}
          <div>
            <label className="block text-sm font-medium mb-2">Filtres rapides</label>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStatusFilter('pending')}
                className={statusFilter === 'pending' ? 'bg-accent' : ''}
                data-testid="quick-filter-pending"
              >
                📥 En attente
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStatusFilter('kept')}
                className={statusFilter === 'kept' ? 'bg-accent' : ''}
                data-testid="quick-filter-kept"
              >
                ✅ Conservés
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStatusFilter('deleted')}
                className={statusFilter === 'deleted' ? 'bg-accent' : ''}
                data-testid="quick-filter-deleted"
              >
                🗑️ Supprimés
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchTerm('important');
                }}
                data-testid="quick-filter-important"
              >
                ⭐ Important
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchTerm('');
                  setSenderFilter('');
                  setStatusFilter('');
                }}
                data-testid="quick-filter-all"
              >
                📄 Tous
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Active filters display */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-2 items-center text-sm" data-testid="active-filters">
          <span className="text-muted-foreground">Filtres actifs:</span>
          {searchTerm && (
            <span className="bg-primary/10 text-primary px-2 py-1 rounded-full text-xs">
              Recherche: "{searchTerm}"
            </span>
          )}
          {senderFilter && (
            <span className="bg-primary/10 text-primary px-2 py-1 rounded-full text-xs">
              Expéditeur: "{senderFilter}"
            </span>
          )}
          {statusFilter && statusFilter !== 'pending' && (
            <span className="bg-primary/10 text-primary px-2 py-1 rounded-full text-xs">
              Statut: {statusFilter === 'kept' ? 'Conservés' : statusFilter === 'deleted' ? 'Supprimés' : 'Tous'}
            </span>
          )}
        </div>
      )}
    </div>
  );
}